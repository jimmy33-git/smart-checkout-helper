"""自動維護雲端優惠清單（過期下架、合併外部來源 JSON、更新時間戳並重新打包 docs/）。"""

from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MOBILE_DIR = PROJECT_ROOT / "backend" / "mobile"
DEALS_DATA_PATH = MOBILE_DIR / "deals-data.json"
DEALS_SOURCES_PATH = MOBILE_DIR / "deals-sources.json"

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from build_mobile_standalone import build_mobile_standalone  # noqa: E402

TZ_TAIPEI = timezone(timedelta(hours=8))


def _normalize_domain(domain: str) -> str:
    val = str(domain or "").strip().lower()
    if "://" in val:
        val = val.split("://", 1)[1]
    val = val.split("?", 1)[0].split("#", 1)[0].split("/", 1)[0]
    if ":" in val:
        val = val.split(":", 1)[0]
    if val.startswith("www."):
        val = val[4:]
    if val.startswith("m."):
        val = val[2:]
    return val


def _is_expired(expires_at: Any, today_str: str) -> bool:
    if not expires_at:
        return False
    raw = str(expires_at).strip()
    if len(raw) >= 10:
        date_part = raw[:10]
        # 比較 YYYY-MM-DD 格式
        if len(date_part) == 10 and date_part[4] == "-" and date_part[7] == "-":
            return date_part < today_str
    return False


def _fetch_json(url: str, timeout: int = 10) -> Any:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "SmartCheckoutDealsUpdater/1.0"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _merge_deal_list(base_deals: list[dict[str, Any]], incoming: list[dict[str, Any]], today_str: str) -> list[dict[str, Any]]:
    merged_map: dict[tuple[str, str], dict[str, Any]] = {}
    for item in base_deals + incoming:
        if not isinstance(item, dict):
            continue
        code = str(item.get("code") or "").strip().upper()
        domain = _normalize_domain(str(item.get("domain") or "general-online"))
        if not code or not domain:
            continue
        if _is_expired(item.get("expires_at"), today_str):
            continue
        normalized = dict(item)
        normalized["domain"] = domain
        normalized["code"] = code
        merged_map[(domain, code)] = normalized
    return list(merged_map.values())


def update_deals_feed(*, now: datetime | None = None) -> dict[str, Any]:
    current_dt = now or datetime.now(TZ_TAIPEI)
    today_str = current_dt.strftime("%Y-%m-%d")

    if not DEALS_DATA_PATH.exists():
        raise FileNotFoundError(f"找不到雲端優惠資料檔：{DEALS_DATA_PATH}")

    data = json.loads(DEALS_DATA_PATH.read_text(encoding="utf-8"))
    base_deals = data.get("deals") if isinstance(data.get("deals"), list) else []
    incoming_deals: list[dict[str, Any]] = []

    if DEALS_SOURCES_PATH.exists():
        sources_cfg = json.loads(DEALS_SOURCES_PATH.read_text(encoding="utf-8"))
        for src in sources_cfg.get("sources", []):
            if not isinstance(src, dict) or not src.get("enabled", True):
                continue
            url = str(src.get("url") or "").strip()
            if not url.startswith(("http://", "https://")):
                continue
            try:
                payload = _fetch_json(url)
                if isinstance(payload, list):
                    incoming_deals.extend(payload)
                elif isinstance(payload, dict) and isinstance(payload.get("deals"), list):
                    incoming_deals.extend(payload["deals"])
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, ValueError) as exc:
                print(f"[警告] 來源抓取失敗（已略過）：{url} -> {exc}")

    merged_deals = _merge_deal_list(base_deals, incoming_deals, today_str)
    data["deals"] = merged_deals
    data["updated_at"] = current_dt.isoformat(timespec="seconds")

    DEALS_DATA_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    outputs = build_mobile_standalone()
    return {
        "deals_count": len(merged_deals),
        "updated_at": data["updated_at"],
        "outputs": outputs,
    }


if __name__ == "__main__":
    summary = update_deals_feed()
    print(f"雲端優惠清單更新完成（共 {summary['deals_count']} 筆有效折扣碼，更新時間 {summary['updated_at']}）")
