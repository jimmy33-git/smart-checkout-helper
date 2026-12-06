"""智慧結帳最佳優惠助手 HTTP 後端伺服器（REST API + 管理後台 + 手機 PWA + 模擬商店）。"""

from __future__ import annotations

import argparse
import json
import mimetypes
import socket
import sys
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

# 確保以任何工作目錄執行 `python3 backend/server.py` 都能正確匯入同層模組
BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from db import DealDatabase, normalize_domain  # noqa: E402
from optimizer import rank_combinations  # noqa: E402
from seed_data import seed_if_empty  # noqa: E402

STATIC_MOUNTS: dict[str, Path] = {
    "/admin": BACKEND_DIR / "admin",
    "/mobile": BACKEND_DIR / "mobile",
    "/demo": PROJECT_ROOT / "demo-store",
    "/shared": PROJECT_ROOT / "extension" / "shared",
}


def detect_lan_ip() -> str:
    """偵測目前電腦在區網內的 IP，方便 vivo X100 Pro 透過 Wi-Fi 連線。"""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("8.8.8.8", 80))
        return sock.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        sock.close()


class AppContext:
    def __init__(self, db: DealDatabase, port: int = 8787) -> None:
        self.db = db
        self.port = port
        self.lan_ip = detect_lan_ip()


def make_handler(ctx: AppContext):
    """建立綁定 AppContext 的 RequestHandler 類別。"""

    class DealRequestHandler(BaseHTTPRequestHandler):
        server_version = "SmartCheckoutDealFinder/1.0"

        def log_message(self, format: str, *args: Any) -> None:
            # 測試或靜默執行時保持簡潔記錄
            sys.stderr.write(f"[API] {self.address_string()} - {format % args}\n")

        def _send_cors_headers(self) -> None:
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

        def _send_json(self, status: int, data: Any) -> None:
            body = json.dumps(data, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self._send_cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _read_json_body(self) -> dict[str, Any]:
            length = int(self.headers.get("Content-Length", "0") or "0")
            if length <= 0:
                return {}
            raw = self.rfile.read(length)
            return json.loads(raw.decode("utf-8"))

        def _serve_static(self, prefix: str, base_dir: Path, rel_path: str) -> bool:
            clean_rel = rel_path.lstrip("/")
            if not clean_rel:
                clean_rel = "index.html"
            target = (base_dir / clean_rel).resolve()
            base_resolved = base_dir.resolve()
            if base_resolved not in target.parents and target != base_resolved:
                self._send_json(HTTPStatus.FORBIDDEN, {"error": "禁止存取路徑"})
                return True
            if target.is_dir():
                target = target / "index.html"
            if not target.exists() or not target.is_file():
                return False

            mime, _ = mimetypes.guess_type(str(target))
            if target.suffix == ".js":
                mime = "application/javascript; charset=utf-8"
            elif target.suffix == ".webmanifest":
                mime = "application/manifest+json; charset=utf-8"
            elif target.suffix in (".html", ".css", ".json", ".svg"):
                mime = f"{mime or 'text/plain'}; charset=utf-8"

            data = target.read_bytes()
            self.send_response(HTTPStatus.OK)
            self._send_cors_headers()
            self.send_header("Content-Type", mime or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return True

        def do_OPTIONS(self) -> None:  # noqa: N802
            self.send_response(HTTPStatus.NO_CONTENT)
            self._send_cors_headers()
            self.end_headers()

        def do_GET(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            path = unquote(parsed.path)
            query = parse_qs(parsed.query)

            if path == "/":
                self.send_response(HTTPStatus.FOUND)
                self.send_header("Location", "/admin/")
                self.end_headers()
                return

            if path == "/api/health":
                self._send_json(
                    HTTPStatus.OK,
                    {
                        "status": "ok",
                        "version": "1.0.0",
                        "lan_ip": ctx.lan_ip,
                        "port": ctx.port,
                        "mobile_url": f"http://{ctx.lan_ip}:{ctx.port}/mobile/",
                        "admin_url": f"http://127.0.0.1:{ctx.port}/admin/",
                    },
                )
                return

            if path == "/api/deals":
                domain = query.get("domain", [None])[0]
                show_all = query.get("all", ["0"])[0] == "1"
                items = ctx.db.list_deals(domain=domain, active_only=not show_all)
                self._send_json(HTTPStatus.OK, {"deals": items})
                return

            if path == "/api/cards":
                self._send_json(HTTPStatus.OK, {"cards": ctx.db.list_cards()})
                return

            if path == "/api/adapters":
                self._send_json(HTTPStatus.OK, {"adapters": ctx.db.list_adapters()})
                return

            if path.startswith("/api/adapters/"):
                domain = normalize_domain(path[len("/api/adapters/") :])
                adapter = ctx.db.get_adapter(domain)
                self._send_json(HTTPStatus.OK, {"adapter": adapter})
                return

            if path == "/api/prefs":
                self._send_json(HTTPStatus.OK, {"prefs": ctx.db.get_prefs()})
                return

            # 靜態頁面與共用模組掛載
            for prefix, base_dir in STATIC_MOUNTS.items():
                if path == prefix:
                    self.send_response(HTTPStatus.FOUND)
                    self.send_header("Location", f"{prefix}/")
                    self.end_headers()
                    return
                if path.startswith(f"{prefix}/"):
                    rel = path[len(prefix) + 1 :]
                    if self._serve_static(prefix, base_dir, rel):
                        return
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "找不到檔案"})
                    return

            self._send_json(HTTPStatus.NOT_FOUND, {"error": "未知的 API 端點"})

        def do_POST(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            path = unquote(parsed.path)
            try:
                body = self._read_json_body()
            except json.JSONDecodeError:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "JSON 格式錯誤"})
                return

            try:
                if path == "/api/deals":
                    deal = ctx.db.upsert_deal(body)
                    self._send_json(HTTPStatus.CREATED, {"deal": deal})
                    return

                if path == "/api/telemetry":
                    deal = ctx.db.record_telemetry(
                        deal_id=body.get("deal_id"),
                        domain=body.get("domain"),
                        code=body.get("code"),
                        success=bool(body.get("success", True)),
                    )
                    if not deal:
                        self._send_json(HTTPStatus.NOT_FOUND, {"error": "找不到對應的折扣碼紀錄"})
                        return
                    self._send_json(HTTPStatus.OK, {"deal": deal})
                    return

                if path == "/api/cards":
                    card = ctx.db.upsert_card(body)
                    self._send_json(HTTPStatus.CREATED, {"card": card})
                    return

                if path == "/api/optimize":
                    domain = str(body.get("domain", "localhost"))
                    base_price = float(body.get("base_price", 0) or 0)
                    selected_card_ids = body.get("selected_card_ids")
                    if selected_card_ids is None:
                        selected_card_ids = ctx.db.get_prefs().get("selectedCardIds", [])
                    deals = body.get("custom_coupons")
                    if deals is None:
                        deals = ctx.db.list_deals(domain=domain, active_only=True)
                    cards = ctx.db.list_cards()
                    result = rank_combinations(
                        base_price=base_price,
                        domain=domain,
                        deals=deals,
                        cards=cards,
                        selected_card_ids=selected_card_ids,
                    )
                    self._send_json(HTTPStatus.OK, result)
                    return

                self._send_json(HTTPStatus.NOT_FOUND, {"error": "未知的 API 端點"})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})

        def do_PUT(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            path = unquote(parsed.path)
            try:
                body = self._read_json_body()
            except json.JSONDecodeError:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "JSON 格式錯誤"})
                return

            try:
                if path.startswith("/api/deals/"):
                    deal_id = int(path[len("/api/deals/") :])
                    updated = ctx.db.update_deal(deal_id, body)
                    if not updated:
                        self._send_json(HTTPStatus.NOT_FOUND, {"error": "找不到折扣碼"})
                        return
                    self._send_json(HTTPStatus.OK, {"deal": updated})
                    return

                if path.startswith("/api/cards/"):
                    card_id = path[len("/api/cards/") :]
                    body["id"] = card_id
                    card = ctx.db.upsert_card(body)
                    self._send_json(HTTPStatus.OK, {"card": card})
                    return

                if path.startswith("/api/adapters/"):
                    domain = path[len("/api/adapters/") :]
                    name = str(body.get("name", domain))
                    config = body.get("config", body)
                    adapter = ctx.db.upsert_adapter(domain, name, config)
                    self._send_json(HTTPStatus.OK, {"adapter": adapter})
                    return

                if path == "/api/prefs":
                    prefs = ctx.db.set_prefs(body)
                    self._send_json(HTTPStatus.OK, {"prefs": prefs})
                    return

                self._send_json(HTTPStatus.NOT_FOUND, {"error": "未知的 API 端點"})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})

        def do_DELETE(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            path = unquote(parsed.path)

            if path.startswith("/api/deals/"):
                try:
                    deal_id = int(path[len("/api/deals/") :])
                except ValueError:
                    self._send_json(HTTPStatus.BAD_REQUEST, {"error": "無效的 ID"})
                    return
                deleted = ctx.db.delete_deal(deal_id)
                if not deleted:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "找不到折扣碼"})
                    return
                self._send_json(HTTPStatus.OK, {"deleted": True})
                return

            if path.startswith("/api/cards/"):
                card_id = path[len("/api/cards/") :]
                deleted = ctx.db.delete_card(card_id)
                if not deleted:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "找不到信用卡"})
                    return
                self._send_json(HTTPStatus.OK, {"deleted": True})
                return

            self._send_json(HTTPStatus.NOT_FOUND, {"error": "未知的 API 端點"})

    return DealRequestHandler


def create_server(host: str = "0.0.0.0", port: int = 8787, db_path: str | None = None) -> tuple[ThreadingHTTPServer, AppContext]:
    db = DealDatabase(db_path=db_path)
    seed_if_empty(db)
    ctx = AppContext(db=db, port=port)
    server = ThreadingHTTPServer((host, port), make_handler(ctx))
    # 更新實際綁定埠號（支援 port=0 測試）
    ctx.port = server.server_address[1]
    return server, ctx


def main() -> None:
    parser = argparse.ArgumentParser(description="智慧結帳最佳優惠助手後端伺服器")
    parser.add_argument("--host", default="0.0.0.0", help="監聽位址（預設 0.0.0.0 支援區網手機連線）")
    parser.add_argument("--port", type=int, default=8787, help="監聽埠號（預設 8787）")
    parser.add_argument("--db", default=None, help="SQLite 資料庫路徑")
    args = parser.parse_args()

    server, ctx = create_server(host=args.host, port=args.port, db_path=args.db)
    print("=" * 64)
    print("智慧結帳最佳優惠助手 - 後端伺服器已啟動")
    print(f"  MacBook 管理後台：http://127.0.0.1:{ctx.port}/admin/")
    print(f"  MacBook 模擬結帳：http://127.0.0.1:{ctx.port}/demo/")
    print(f"  vivo X100 Pro 手機助手：http://{ctx.lan_ip}:{ctx.port}/mobile/")
    print(f"  擴充功能遠端 API 位址：http://{ctx.lan_ip}:{ctx.port}")
    print("=" * 64)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n正在關閉伺服器...")
    finally:
        server.server_close()
        ctx.db.close()


if __name__ == "__main__":
    main()
