"""自動化單元與整合測試：涵蓋 SQLite CRUD、試算引擎邊界、HTTP API、靜態頁面與擴充功能完整性。"""

from __future__ import annotations

import json
import sys
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = PROJECT_ROOT / "backend"
EXT_DIR = PROJECT_ROOT / "extension"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from db import DealDatabase, domain_candidates  # noqa: E402
from optimizer import calculate_card_reward, calculate_coupon_discount, rank_combinations  # noqa: E402
from seed_data import seed_if_empty  # noqa: E402
from server import create_server  # noqa: E402


class TestDatabaseAndSeed(unittest.TestCase):
    def setUp(self) -> None:
        self.db = DealDatabase(":memory:")
        seed_if_empty(self.db)

    def tearDown(self) -> None:
        self.db.close()

    def test_seed_populated_and_idempotent(self) -> None:
        cards = self.db.list_cards()
        deals = self.db.list_deals(active_only=False)
        adapters = self.db.list_adapters()
        self.assertGreaterEqual(len(cards), 6)
        self.assertGreaterEqual(len(deals), 9)
        self.assertGreaterEqual(len(adapters), 5)

        # 再次呼叫 seed_if_empty 不應產生重複資料
        seed_if_empty(self.db)
        self.assertEqual(len(self.db.list_cards()), len(cards))

    def test_subdomain_and_localhost_matching(self) -> None:
        self.assertIn("momoshop.com.tw", domain_candidates("checkout.momoshop.com.tw"))
        self.assertIn("localhost", domain_candidates("127.0.0.1"))

        momo_deals = self.db.list_deals(domain="checkout.momoshop.com.tw")
        self.assertTrue(any(d["code"] == "MOMO100" for d in momo_deals))

        local_deals = self.db.list_deals(domain="127.0.0.1")
        self.assertTrue(any(d["code"] == "VIP20" for d in local_deals))

        adapter = self.db.get_adapter("checkout.shopee.tw")
        self.assertIsNotNone(adapter)
        self.assertEqual(adapter["domain"], "shopee.tw")

    def test_deals_crud_and_telemetry_sorting(self) -> None:
        created = self.db.upsert_deal(
            {
                "domain": "shop.example.com",
                "code": "TEST50",
                "title": "測試折 50",
                "discount_type": "fixed",
                "discount_value": 50,
                "min_spend": 100,
            }
        )
        other = self.db.upsert_deal(
            {
                "domain": "shop.example.com",
                "code": "LOW10",
                "title": "測試折 10",
                "discount_type": "fixed",
                "discount_value": 10,
                "min_spend": 0,
            }
        )
        # 回報 TEST50 成功多次、LOW10 失敗多次，驗證排序將 TEST50 排在最前
        for _ in range(4):
            self.db.record_telemetry(deal_id=created["id"], success=True)
        for _ in range(4):
            self.db.record_telemetry(deal_id=other["id"], success=False)

        listed = self.db.list_deals(domain="shop.example.com")
        self.assertEqual(listed[0]["code"], "TEST50")
        self.assertGreater(listed[0]["success_rate"], listed[1]["success_rate"])

        updated = self.db.update_deal(created["id"], {"title": "更新後折 50"})
        self.assertEqual(updated["title"], "更新後折 50")
        self.assertTrue(self.db.delete_deal(created["id"]))
        self.assertIsNone(self.db.get_deal(created["id"]))


class TestOptimizerEngine(unittest.TestCase):
    def test_coupon_min_spend_and_cap(self) -> None:
        deal_min5000 = {
            "code": "MIN5000",
            "discount_type": "fixed",
            "discount_value": 800,
            "min_spend": 5000,
            "max_discount": None,
        }
        self.assertEqual(calculate_coupon_discount(1500, deal_min5000), 0.0)
        self.assertEqual(calculate_coupon_discount(5000, deal_min5000), 800.0)

        deal_vip20 = {
            "code": "VIP20",
            "discount_type": "percent",
            "discount_value": 20,
            "min_spend": 800,
            "max_discount": 300,
        }
        # 1500 * 20% = 300；3000 * 20% = 600 但受限於上限 300
        self.assertEqual(calculate_coupon_discount(1500, deal_vip20), 300.0)
        self.assertEqual(calculate_coupon_discount(3000, deal_vip20), 300.0)

    def test_card_reward_cap_and_domain_bonus(self) -> None:
        card = {
            "id": "ubear",
            "name": "玉山 U Bear 卡",
            "bank": "玉山銀行",
            "base_rate": 0.01,
            "rules": [
                {
                    "label": "網購 3% 上限 200",
                    "domains": ["shopee.tw"],
                    "rate": 0.03,
                    "min_spend": 0,
                    "cap": 200,
                }
            ],
        }
        # 在指定通路消費 10000：3% 本應 300，受限於 cap 200
        res_shopee = calculate_card_reward(10000, "shopee.tw", card)
        self.assertEqual(res_shopee["reward"], 200.0)

        # 非指定通路僅走一般消費 1%
        res_other = calculate_card_reward(10000, "other-brand.com", card)
        self.assertEqual(res_other["reward"], 100.0)

    def test_rank_combinations_baseline_and_best(self) -> None:
        db = DealDatabase(":memory:")
        seed_if_empty(db)
        try:
            deals = db.list_deals(domain="localhost")
            cards = db.list_cards()
            result = rank_combinations(
                base_price=1500,
                domain="localhost",
                deals=deals,
                cards=cards,
                selected_card_ids=["cathay-cube", "esun-ubear"],
            )
            self.assertIsNotNone(result["best"])
            # 1500 用 VIP20 折 300 變 1200，再配 3% 回饋 36 => 淨付 1164
            self.assertEqual(result["best"]["coupon_code"], "VIP20")
            self.assertEqual(result["best"]["discounted_price"], 1200.0)
            self.assertEqual(result["best"]["net_cost"], 1164.0)

            # 若沒有符合任何折扣碼，仍需保留原價基準組合
            no_coupon = rank_combinations(
                base_price=100,
                domain="unknown-store.tw",
                deals=[],
                cards=cards,
                selected_card_ids=["esun-ubear"],
            )
            self.assertIsNone(no_coupon["best"]["coupon_code"])
            self.assertEqual(no_coupon["best"]["net_cost"], 99.0)
        finally:
            db.close()


class TestHttpServerIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server, cls.ctx = create_server(host="127.0.0.1", port=0, db_path=":memory:")
        cls.base_url = f"http://127.0.0.1:{cls.ctx.port}"
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.ctx.db.close()

    def _request_json(self, method: str, path: str, payload: dict | None = None) -> tuple[int, dict]:
        data = None if payload is None else json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            f"{self.base_url}{path}",
            data=data,
            method=method,
            headers={"Content-Type": "application/json"} if data is not None else {},
        )
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))

    def _get_text(self, path: str) -> tuple[int, str]:
        with urllib.request.urlopen(f"{self.base_url}{path}", timeout=5) as resp:
            return resp.status, resp.read().decode("utf-8")

    def test_api_endpoints(self) -> None:
        status, health = self._request_json("GET", "/api/health")
        self.assertEqual(status, 200)
        self.assertEqual(health["status"], "ok")

        status, created = self._request_json(
            "POST",
            "/api/deals",
            {
                "domain": "api-test.tw",
                "code": "API100",
                "title": "API 測試折百",
                "discount_type": "fixed",
                "discount_value": 100,
                "min_spend": 500,
            },
        )
        self.assertEqual(status, 201)
        deal_id = created["deal"]["id"]

        status, opt = self._request_json(
            "POST",
            "/api/optimize",
            {"domain": "api-test.tw", "base_price": 1000, "selected_card_ids": ["esun-ubear"]},
        )
        self.assertEqual(status, 200)
        self.assertEqual(opt["best"]["coupon_code"], "API100")

        status, prefs = self._request_json("PUT", "/api/prefs", {"selectedCardIds": ["cathay-cube"]})
        self.assertEqual(status, 200)
        self.assertEqual(prefs["prefs"]["selectedCardIds"], ["cathay-cube"])

        status, deleted = self._request_json("DELETE", f"/api/deals/{deal_id}")
        self.assertEqual(status, 200)
        self.assertTrue(deleted["deleted"])

    def test_static_pages_served(self) -> None:
        for path in ("/admin/", "/mobile/", "/demo/", "/shared/optimizer.js", "/mobile/manifest.webmanifest", "/mobile/sw.js"):
            status, body = self._get_text(path)
            self.assertEqual(status, 200, f"{path} 回應非 200")
            self.assertGreater(len(body), 20)

        for binary_path in ("/mobile/icon-192.png", "/mobile/icon-512.png"):
            with urllib.request.urlopen(f"{self.base_url}{binary_path}", timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                self.assertGreater(len(resp.read()), 100)


class TestExtensionIntegrity(unittest.TestCase):
    def test_manifest_files_exist(self) -> None:
        manifest_path = EXT_DIR / "manifest.json"
        self.assertTrue(manifest_path.exists())
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

        self.assertEqual(manifest["manifest_version"], 3)
        self.assertTrue((EXT_DIR / manifest["background"]["service_worker"]).exists())
        self.assertTrue((EXT_DIR / manifest["action"]["default_popup"]).exists())

        for icon_path in manifest["icons"].values():
            self.assertTrue((EXT_DIR / icon_path).exists(), f"缺少圖示：{icon_path}")

        for cs in manifest["content_scripts"]:
            self.assertNotIn("type", cs, "MV3 content_scripts 不應直接設定 type: module")
            for js_file in cs["js"]:
                self.assertTrue((EXT_DIR / js_file).exists(), f"缺少 content script：{js_file}")

        for war in manifest["web_accessible_resources"]:
            for pattern in war["resources"]:
                folder = pattern.rstrip("/*")
                self.assertTrue((EXT_DIR / folder).exists(), f"缺少 web_accessible_resources 目錄：{folder}")

    def test_mobile_pwa_and_standalone_build(self) -> None:
        mobile_dir = BACKEND_DIR / "mobile"
        for req_file in ("sw.js", "icon-192.png", "icon-512.png", "manifest.webmanifest"):
            self.assertTrue((mobile_dir / req_file).exists(), f"缺少手機 PWA 檔案：{req_file}")

        manifest = json.loads((mobile_dir / "manifest.webmanifest").read_text(encoding="utf-8"))
        self.assertEqual(manifest["start_url"], "./")

        scripts_dir = PROJECT_ROOT / "scripts"
        if str(scripts_dir) not in sys.path:
            sys.path.insert(0, str(scripts_dir))
        from build_mobile_standalone import build_mobile_standalone

        outputs = build_mobile_standalone()
        self.assertTrue((outputs["pwa_dir"] / "index.html").exists())
        self.assertTrue((outputs["pwa_dir"] / "sw.js").exists())
        self.assertTrue(outputs["pwa_zip"].exists())
        self.assertTrue(outputs["single_html"].exists())

        single_content = outputs["single_html"].read_text(encoding="utf-8")
        self.assertNotIn('src="./mobile.js"', single_content)
        self.assertNotIn('href="./mobile.css"', single_content)
        self.assertIn("rankLocalCombinations", single_content)


if __name__ == "__main__":
    unittest.main()
