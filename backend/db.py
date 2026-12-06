"""SQLite 資料庫管理模組：儲存折扣碼、信用卡規則、站點適配器設定與使用者偏好。"""

from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_domain(domain: str | None) -> str:
    """標準化網域名稱（小寫、移除協定與埠號）。"""
    if not domain:
        return ""
    value = domain.strip().lower()
    if "://" in value:
        value = value.split("://", 1)[1]
    value = value.split("/", 1)[0]
    if ":" in value:
        value = value.split(":", 1)[0]
    if value.startswith("www."):
        value = value[4:]
    return value


def domain_candidates(domain: str | None) -> list[str]:
    """產生網域匹配候選清單，支援子網域回溯父網域，並將 127.0.0.1 與 localhost 視為互通。"""
    norm = normalize_domain(domain)
    if not norm:
        return []
    candidates: list[str] = [norm]
    if norm in ("127.0.0.1", "localhost"):
        alt = "localhost" if norm == "127.0.0.1" else "127.0.0.1"
        candidates.append(alt)
        return candidates

    parts = norm.split(".")
    # 針對多層子網域逐步往父網域比對，至少保留主網域兩段（或 .com.tw 等三段）
    for i in range(1, len(parts) - 1):
        parent = ".".join(parts[i:])
        if parent not in candidates:
            candidates.append(parent)
    return candidates


class DealDatabase:
    """封裝 SQLite 讀寫與執行緒安全鎖。"""

    def __init__(self, db_path: str | Path | None = None) -> None:
        if db_path is None:
            default_dir = Path(__file__).resolve().parent / "data"
            default_dir.mkdir(parents=True, exist_ok=True)
            self.db_path = str(default_dir / "deals.db")
        else:
            self.db_path = str(db_path)
            if self.db_path != ":memory:":
                Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)

        self._lock = threading.RLock()
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    def _init_schema(self) -> None:
        with self._lock:
            cur = self._conn.cursor()
            cur.executescript(
                """
                CREATE TABLE IF NOT EXISTS deals (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    domain TEXT NOT NULL,
                    code TEXT NOT NULL,
                    title TEXT NOT NULL,
                    discount_type TEXT NOT NULL,
                    discount_value REAL NOT NULL DEFAULT 0,
                    min_spend REAL NOT NULL DEFAULT 0,
                    max_discount REAL,
                    success_count INTEGER NOT NULL DEFAULT 0,
                    fail_count INTEGER NOT NULL DEFAULT 0,
                    source TEXT DEFAULT 'manual',
                    active INTEGER NOT NULL DEFAULT 1,
                    updated_at TEXT NOT NULL,
                    UNIQUE(domain, code)
                );

                CREATE TABLE IF NOT EXISTS cards (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    bank TEXT NOT NULL,
                    base_rate REAL NOT NULL DEFAULT 0.01,
                    rules_json TEXT NOT NULL,
                    enabled_by_default INTEGER NOT NULL DEFAULT 0,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS adapters (
                    domain TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    config_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS user_prefs (
                    key TEXT PRIMARY KEY,
                    value_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                """
            )
            self._conn.commit()

    def _row_to_deal(self, row: sqlite3.Row) -> dict[str, Any]:
        success = int(row["success_count"])
        fail = int(row["fail_count"])
        score = (success + 1) / (success + fail + 2)
        return {
            "id": row["id"],
            "domain": row["domain"],
            "code": row["code"],
            "title": row["title"],
            "discount_type": row["discount_type"],
            "discount_value": float(row["discount_value"]),
            "min_spend": float(row["min_spend"]),
            "max_discount": None if row["max_discount"] is None else float(row["max_discount"]),
            "success_count": success,
            "fail_count": fail,
            "success_rate": round(score, 4),
            "source": row["source"],
            "active": bool(row["active"]),
            "updated_at": row["updated_at"],
        }

    def _row_to_card(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "id": row["id"],
            "name": row["name"],
            "bank": row["bank"],
            "base_rate": float(row["base_rate"]),
            "rules": json.loads(row["rules_json"]),
            "enabled_by_default": bool(row["enabled_by_default"]),
            "updated_at": row["updated_at"],
        }

    def _row_to_adapter(self, row: sqlite3.Row) -> dict[str, Any]:
        return {
            "domain": row["domain"],
            "name": row["name"],
            "config": json.loads(row["config_json"]),
            "updated_at": row["updated_at"],
        }

    # --- 折扣碼 CRUD ---

    def list_deals(self, domain: str | None = None, active_only: bool = True) -> list[dict[str, Any]]:
        with self._lock:
            cur = self._conn.cursor()
            if domain:
                candidates = domain_candidates(domain)
                if not candidates:
                    return []
                placeholders = ",".join("?" for _ in candidates)
                sql = f"SELECT * FROM deals WHERE domain IN ({placeholders})"
                params: list[Any] = list(candidates)
                if active_only:
                    sql += " AND active = 1"
                cur.execute(sql, params)
            else:
                sql = "SELECT * FROM deals"
                if active_only:
                    sql += " WHERE active = 1"
                cur.execute(sql)

            items = [self._row_to_deal(r) for r in cur.fetchall()]
            # 依貝氏平滑成功率與成功次數由高到低排序
            items.sort(key=lambda d: (d["success_rate"], d["success_count"], d["id"]), reverse=True)
            return items

    def get_deal(self, deal_id: int) -> dict[str, Any] | None:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("SELECT * FROM deals WHERE id = ?", (deal_id,))
            row = cur.fetchone()
            return self._row_to_deal(row) if row else None

    def upsert_deal(self, payload: dict[str, Any]) -> dict[str, Any]:
        domain = normalize_domain(payload.get("domain", ""))
        code = str(payload.get("code", "")).strip().upper()
        if not domain or not code:
            raise ValueError("網域 (domain) 與折扣碼 (code) 為必填欄位")

        title = str(payload.get("title", code)).strip() or code
        discount_type = str(payload.get("discount_type", "fixed")).strip().lower()
        if discount_type not in ("fixed", "percent"):
            raise ValueError("discount_type 僅支援 fixed 或 percent")

        discount_value = float(payload.get("discount_value", 0) or 0)
        min_spend = float(payload.get("min_spend", 0) or 0)
        raw_max = payload.get("max_discount")
        max_discount = None if raw_max in (None, "", "null") else float(raw_max)
        source = str(payload.get("source", "manual")).strip() or "manual"
        active = 1 if payload.get("active", True) else 0
        now = _utc_now()

        with self._lock:
            cur = self._conn.cursor()
            cur.execute(
                """
                INSERT INTO deals (
                    domain, code, title, discount_type, discount_value,
                    min_spend, max_discount, success_count, fail_count,
                    source, active, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(domain, code) DO UPDATE SET
                    title = excluded.title,
                    discount_type = excluded.discount_type,
                    discount_value = excluded.discount_value,
                    min_spend = excluded.min_spend,
                    max_discount = excluded.max_discount,
                    source = excluded.source,
                    active = excluded.active,
                    updated_at = excluded.updated_at
                """,
                (
                    domain,
                    code,
                    title,
                    discount_type,
                    discount_value,
                    min_spend,
                    max_discount,
                    int(payload.get("success_count", 0) or 0),
                    int(payload.get("fail_count", 0) or 0),
                    source,
                    active,
                    now,
                ),
            )
            self._conn.commit()
            cur.execute("SELECT * FROM deals WHERE domain = ? AND code = ?", (domain, code))
            return self._row_to_deal(cur.fetchone())

    def update_deal(self, deal_id: int, payload: dict[str, Any]) -> dict[str, Any] | None:
        existing = self.get_deal(deal_id)
        if not existing:
            return None

        domain = normalize_domain(payload.get("domain", existing["domain"]))
        code = str(payload.get("code", existing["code"])).strip().upper()
        title = str(payload.get("title", existing["title"])).strip() or code
        discount_type = str(payload.get("discount_type", existing["discount_type"])).strip().lower()
        if discount_type not in ("fixed", "percent"):
            raise ValueError("discount_type 僅支援 fixed 或 percent")
        discount_value = float(payload.get("discount_value", existing["discount_value"]))
        min_spend = float(payload.get("min_spend", existing["min_spend"]))
        if "max_discount" in payload:
            raw_max = payload.get("max_discount")
            max_discount = None if raw_max in (None, "", "null") else float(raw_max)
        else:
            max_discount = existing["max_discount"]
        source = str(payload.get("source", existing["source"])).strip() or "manual"
        active = 1 if payload.get("active", existing["active"]) else 0
        now = _utc_now()

        with self._lock:
            cur = self._conn.cursor()
            cur.execute(
                """
                UPDATE deals SET
                    domain = ?, code = ?, title = ?, discount_type = ?,
                    discount_value = ?, min_spend = ?, max_discount = ?,
                    source = ?, active = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    domain,
                    code,
                    title,
                    discount_type,
                    discount_value,
                    min_spend,
                    max_discount,
                    source,
                    active,
                    now,
                    deal_id,
                ),
            )
            self._conn.commit()
            return self.get_deal(deal_id)

    def delete_deal(self, deal_id: int) -> bool:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("DELETE FROM deals WHERE id = ?", (deal_id,))
            self._conn.commit()
            return cur.rowcount > 0

    def record_telemetry(
        self,
        *,
        deal_id: int | None = None,
        domain: str | None = None,
        code: str | None = None,
        success: bool = True,
    ) -> dict[str, Any] | None:
        with self._lock:
            cur = self._conn.cursor()
            target_id = deal_id
            if target_id is None and domain and code:
                candidates = domain_candidates(domain)
                norm_code = code.strip().upper()
                if candidates:
                    placeholders = ",".join("?" for _ in candidates)
                    cur.execute(
                        f"SELECT id FROM deals WHERE domain IN ({placeholders}) AND code = ? LIMIT 1",
                        [*candidates, norm_code],
                    )
                    row = cur.fetchone()
                    if row:
                        target_id = int(row["id"])

            if target_id is None:
                return None

            col = "success_count" if success else "fail_count"
            cur.execute(
                f"UPDATE deals SET {col} = {col} + 1, updated_at = ? WHERE id = ?",
                (_utc_now(), target_id),
            )
            self._conn.commit()
            return self.get_deal(target_id)

    # --- 信用卡 CRUD ---

    def list_cards(self) -> list[dict[str, Any]]:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("SELECT * FROM cards ORDER BY bank ASC, name ASC")
            return [self._row_to_card(r) for r in cur.fetchall()]

    def get_card(self, card_id: str) -> dict[str, Any] | None:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("SELECT * FROM cards WHERE id = ?", (card_id,))
            row = cur.fetchone()
            return self._row_to_card(row) if row else None

    def upsert_card(self, payload: dict[str, Any]) -> dict[str, Any]:
        card_id = str(payload.get("id", "")).strip()
        name = str(payload.get("name", "")).strip()
        bank = str(payload.get("bank", "")).strip()
        if not card_id or not name or not bank:
            raise ValueError("信用卡 id、name 與 bank 為必填欄位")

        base_rate = float(payload.get("base_rate", 0.01) or 0.01)
        rules = payload.get("rules", [])
        if isinstance(rules, str):
            rules = json.loads(rules)
        enabled_by_default = 1 if payload.get("enabled_by_default", False) else 0
        now = _utc_now()

        with self._lock:
            cur = self._conn.cursor()
            cur.execute(
                """
                INSERT INTO cards (id, name, bank, base_rate, rules_json, enabled_by_default, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    bank = excluded.bank,
                    base_rate = excluded.base_rate,
                    rules_json = excluded.rules_json,
                    enabled_by_default = excluded.enabled_by_default,
                    updated_at = excluded.updated_at
                """,
                (card_id, name, bank, base_rate, json.dumps(rules, ensure_ascii=False), enabled_by_default, now),
            )
            self._conn.commit()
            return self.get_card(card_id)  # type: ignore[return-value]

    def delete_card(self, card_id: str) -> bool:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("DELETE FROM cards WHERE id = ?", (card_id,))
            self._conn.commit()
            return cur.rowcount > 0

    # --- 站點適配器設定 CRUD ---

    def list_adapters(self) -> list[dict[str, Any]]:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("SELECT * FROM adapters ORDER BY domain ASC")
            return [self._row_to_adapter(r) for r in cur.fetchall()]

    def get_adapter(self, domain: str) -> dict[str, Any] | None:
        candidates = domain_candidates(domain)
        if not candidates:
            return None
        with self._lock:
            cur = self._conn.cursor()
            for cand in candidates:
                cur.execute("SELECT * FROM adapters WHERE domain = ?", (cand,))
                row = cur.fetchone()
                if row:
                    return self._row_to_adapter(row)
        return None

    def upsert_adapter(self, domain: str, name: str, config: dict[str, Any]) -> dict[str, Any]:
        norm_domain = normalize_domain(domain)
        if not norm_domain:
            raise ValueError("網域 (domain) 不可為空")
        now = _utc_now()
        with self._lock:
            cur = self._conn.cursor()
            cur.execute(
                """
                INSERT INTO adapters (domain, name, config_json, updated_at)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(domain) DO UPDATE SET
                    name = excluded.name,
                    config_json = excluded.config_json,
                    updated_at = excluded.updated_at
                """,
                (norm_domain, name.strip() or norm_domain, json.dumps(config, ensure_ascii=False), now),
            )
            self._conn.commit()
            return self.get_adapter(norm_domain)  # type: ignore[return-value]

    # --- 使用者偏好設定 ---

    def get_prefs(self, key: str = "global") -> dict[str, Any]:
        with self._lock:
            cur = self._conn.cursor()
            cur.execute("SELECT value_json FROM user_prefs WHERE key = ?", (key,))
            row = cur.fetchone()
            if not row:
                return {"selectedCardIds": []}
            return json.loads(row["value_json"])

    def set_prefs(self, value: dict[str, Any], key: str = "global") -> dict[str, Any]:
        now = _utc_now()
        with self._lock:
            cur = self._conn.cursor()
            cur.execute(
                """
                INSERT INTO user_prefs (key, value_json, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET
                    value_json = excluded.value_json,
                    updated_at = excluded.updated_at
                """,
                (key, json.dumps(value, ensure_ascii=False), now),
            )
            self._conn.commit()
            return self.get_prefs(key)
