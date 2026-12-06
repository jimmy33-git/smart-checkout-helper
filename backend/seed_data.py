"""預設資料種子模組：初始化測試優惠碼、台灣常見網購信用卡範本與站點適配器選擇器。"""

from __future__ import annotations

from typing import Any

from db import DealDatabase

DEFAULT_CARDS: list[dict[str, Any]] = [
    {
        "id": "cathay-cube",
        "name": "國泰世華 CUBE 卡",
        "bank": "國泰世華",
        "base_rate": 0.003,
        "enabled_by_default": True,
        "rules": [
            {
                "label": "玩數位權益（網購指定通路 3% 範本）",
                "domains": ["momoshop.com.tw", "pchome.com.tw", "shopee.tw", "amazon.com", "localhost"],
                "rate": 0.03,
                "min_spend": 0,
                "cap": None,
                "note": "範本規則，請依當期切換權益與銀行最新公告調整",
            }
        ],
    },
    {
        "id": "esun-ubear",
        "name": "玉山 U Bear 卡",
        "bank": "玉山銀行",
        "base_rate": 0.01,
        "enabled_by_default": True,
        "rules": [
            {
                "label": "網購消費 3% 回饋（月上限 200 元範本）",
                "domains": ["momoshop.com.tw", "pchome.com.tw", "shopee.tw", "myshopify.com", "localhost"],
                "rate": 0.03,
                "min_spend": 0,
                "cap": 200,
                "note": "範本規則，每月加碼上限約 200 元",
            }
        ],
    },
    {
        "id": "taishin-gogo",
        "name": "台新 @GoGo 卡",
        "bank": "台新銀行",
        "base_rate": 0.003,
        "enabled_by_default": True,
        "rules": [
            {
                "label": "精選網購 3%（月上限 1,500 元範本）",
                "domains": ["shopee.tw", "momoshop.com.tw", "pchome.com.tw", "amazon.com", "localhost"],
                "rate": 0.03,
                "min_spend": 0,
                "cap": 1500,
                "note": "範本規則，需綁定 Richart 帳戶扣繳",
            }
        ],
    },
    {
        "id": "ubot-linebank",
        "name": "聯邦 LINE Bank 聯名卡",
        "bank": "聯邦銀行",
        "base_rate": 0.01,
        "enabled_by_default": False,
        "rules": [
            {
                "label": "指定網購加碼 4%（月上限 300 元範本）",
                "domains": ["shopee.tw", "momoshop.com.tw", "pchome.com.tw", "localhost"],
                "rate": 0.04,
                "min_spend": 0,
                "cap": 300,
                "note": "範本規則，可依活動條件調整",
            }
        ],
    },
    {
        "id": "fubon-j",
        "name": "台北富邦 J 卡",
        "bank": "台北富邦",
        "base_rate": 0.01,
        "enabled_by_default": False,
        "rules": [
            {
                "label": "海外網購加碼 3%（上限 600 元範本）",
                "domains": ["amazon.com", "myshopify.com", "localhost"],
                "rate": 0.03,
                "min_spend": 0,
                "cap": 600,
                "note": "範本規則，海外與一般回饋依銀行公告為準",
            }
        ],
    },
    {
        "id": "dbs-eco",
        "name": "星展 eco 永續卡",
        "bank": "星展銀行",
        "base_rate": 0.012,
        "enabled_by_default": False,
        "rules": [
            {
                "label": "海外指定消費 5%（上限 1,000 元範本）",
                "domains": ["amazon.com"],
                "rate": 0.05,
                "min_spend": 0,
                "cap": 1000,
                "note": "範本規則，請依星展官網最新規定為主",
            }
        ],
    },
]

DEFAULT_DEALS: list[dict[str, Any]] = [
    # 本地模擬結帳頁測試折扣碼
    {
        "domain": "localhost",
        "code": "WELCOME50",
        "title": "新客見面禮現折 $50",
        "discount_type": "fixed",
        "discount_value": 50,
        "min_spend": 0,
        "max_discount": None,
        "success_count": 8,
        "fail_count": 1,
        "source": "seed",
        "active": True,
    },
    {
        "domain": "localhost",
        "code": "SAVE150",
        "title": "滿千現折 $150",
        "discount_type": "fixed",
        "discount_value": 150,
        "min_spend": 1000,
        "max_discount": None,
        "success_count": 12,
        "fail_count": 2,
        "source": "seed",
        "active": True,
    },
    {
        "domain": "localhost",
        "code": "VIP20",
        "title": "VIP 結帳 8 折（上限折 $300）",
        "discount_type": "percent",
        "discount_value": 20,
        "min_spend": 800,
        "max_discount": 300,
        "success_count": 15,
        "fail_count": 1,
        "source": "seed",
        "active": True,
    },
    {
        "domain": "localhost",
        "code": "MIN5000",
        "title": "高額滿 $5,000 折 $800",
        "discount_type": "fixed",
        "discount_value": 800,
        "min_spend": 5000,
        "max_discount": None,
        "success_count": 2,
        "fail_count": 3,
        "source": "seed",
        "active": True,
    },
    {
        "domain": "localhost",
        "code": "EXPIRED99",
        "title": "已過期測試折扣碼",
        "discount_type": "fixed",
        "discount_value": 99,
        "min_spend": 0,
        "max_discount": None,
        "success_count": 0,
        "fail_count": 5,
        "source": "seed",
        "active": True,
    },
    # 台灣與國際電商範例折扣碼（可於後台隨時增修）
    {
        "domain": "momoshop.com.tw",
        "code": "MOMO100",
        "title": "範例活動碼：滿 $1,200 折 $100",
        "discount_type": "fixed",
        "discount_value": 100,
        "min_spend": 1200,
        "max_discount": None,
        "success_count": 4,
        "fail_count": 1,
        "source": "seed-sample",
        "active": True,
    },
    {
        "domain": "24h.pchome.com.tw",
        "code": "PCHOME88",
        "title": "範例活動碼：全站滿 $1,500 現折 $88",
        "discount_type": "fixed",
        "discount_value": 88,
        "min_spend": 1500,
        "max_discount": None,
        "success_count": 3,
        "fail_count": 1,
        "source": "seed-sample",
        "active": True,
    },
    {
        "domain": "shopee.tw",
        "code": "SHOPEE95",
        "title": "範例活動碼：95 折券（上限 $150）",
        "discount_type": "percent",
        "discount_value": 5,
        "min_spend": 500,
        "max_discount": 150,
        "success_count": 6,
        "fail_count": 2,
        "source": "seed-sample",
        "active": True,
    },
    {
        "domain": "amazon.com",
        "code": "SAVE10NOW",
        "title": "範例活動碼：滿 $100 折 $10",
        "discount_type": "fixed",
        "discount_value": 10,
        "min_spend": 100,
        "max_discount": None,
        "success_count": 3,
        "fail_count": 1,
        "source": "seed-sample",
        "active": True,
    },
    {
        "domain": "myshopify.com",
        "code": "WELCOME10",
        "title": "Shopify 品牌常見首購 9 折碼",
        "discount_type": "percent",
        "discount_value": 10,
        "min_spend": 0,
        "max_discount": 500,
        "success_count": 5,
        "fail_count": 2,
        "source": "seed-sample",
        "active": True,
    },
]

DEFAULT_ADAPTERS: list[dict[str, Any]] = [
    {
        "domain": "localhost",
        "name": "本地模擬結帳頁",
        "config": {
            "totalPriceSelectors": ["#final-total", "[data-checkout-total]"],
            "couponInputSelectors": ["#coupon-code-input", "input[name='coupon']"],
            "applyButtonSelectors": ["#apply-coupon-btn"],
            "removeButtonSelectors": ["#remove-coupon-btn"],
            "claimButtonSelectors": [".claim-coupon-btn:not([disabled])"],
            "settleDelayMs": 220,
        },
    },
    {
        "domain": "momoshop.com.tw",
        "name": "momo 購物網",
        "config": {
            "totalPriceSelectors": [
                ".totalAmount .price",
                ".checkoutTotal .amount",
                "[data-testid='checkout-total']",
                ".orderSummary .finalPrice",
            ],
            "couponInputSelectors": [
                "input[name*='coupon' i]",
                "input[id*='coupon' i]",
                "input[placeholder*='折價券']",
                "input[placeholder*='折扣碼']",
            ],
            "applyButtonSelectors": [
                "button[id*='coupon' i]",
                ".couponArea button",
                "button[data-action='apply-coupon']",
            ],
            "removeButtonSelectors": ["button[data-action='remove-coupon']", ".coupon-remove"],
            "claimButtonSelectors": [
                "button[class*='getCoupon' i]:not([disabled])",
                ".couponCard button:not([disabled])",
            ],
            "settleDelayMs": 800,
        },
    },
    {
        "domain": "24h.pchome.com.tw",
        "name": "PChome 24h 購物",
        "config": {
            "totalPriceSelectors": [
                ".c-checkoutTotal__price",
                "[data-qa='total-price']",
                ".order-total .price",
            ],
            "couponInputSelectors": [
                "input[placeholder*='折扣碼']",
                "input[placeholder*='折價券']",
                "input[name*='promo' i]",
            ],
            "applyButtonSelectors": [
                "button[data-qa='apply-promo']",
                ".promo-box button",
            ],
            "removeButtonSelectors": [".promo-box .btn-remove"],
            "claimButtonSelectors": [
                "button[data-qa*='claim']:not([disabled])",
                ".coupon-claim-btn:not([disabled])",
            ],
            "settleDelayMs": 800,
        },
    },
    {
        "domain": "shopee.tw",
        "name": "蝦皮購物",
        "config": {
            "totalPriceSelectors": [
                "[data-testid='checkout-total-payment']",
                ".checkout-total-payment",
                ".shopee-checkout-total",
            ],
            "couponInputSelectors": [
                "input[placeholder*='優惠券代碼']",
                "input[placeholder*='折扣碼']",
                "input[placeholder*='Shopee Voucher' i]",
            ],
            "applyButtonSelectors": [
                "button[data-testid='voucher-apply-button']",
                ".voucher-input-box button",
            ],
            "removeButtonSelectors": ["button[data-testid='voucher-remove-button']"],
            "claimButtonSelectors": [
                "button[class*='voucher' i][class*='claim' i]:not([disabled])",
            ],
            "settleDelayMs": 950,
        },
    },
    {
        "domain": "amazon.com",
        "name": "Amazon",
        "config": {
            "totalPriceSelectors": [
                ".grand-total-price",
                "#subtotals-marketplace-table .order-summary-grand-total",
                "[data-testid='order-total']",
            ],
            "couponInputSelectors": [
                "input[name='ppw-claimCode']",
                "#spc-gcpromoinput",
                "input[placeholder*='gift card or promotional code' i]",
            ],
            "applyButtonSelectors": [
                "input[name='ppw-claimCodeApplyPressed']",
                "#gcApplyButtonId input",
                "#gcApplyButtonId",
            ],
            "removeButtonSelectors": ["a[href*='removePromo']", ".pmts-remove-promo"],
            "claimButtonSelectors": [
                "input[type='checkbox'][id*='coupon' i]:not(:checked)",
                "button[data-action*='coupon']:not([disabled])",
            ],
            "settleDelayMs": 1000,
        },
    },
]


def seed_if_empty(db: DealDatabase) -> None:
    """僅在資料表為空時寫入預設資料，避免覆蓋使用者自行修改的紀錄。"""
    if not db.list_cards():
        for card in DEFAULT_CARDS:
            db.upsert_card(card)

    if not db.list_deals(active_only=False):
        for deal in DEFAULT_DEALS:
            db.upsert_deal(deal)

    if not db.list_adapters():
        for adapter in DEFAULT_ADAPTERS:
            db.upsert_adapter(adapter["domain"], adapter["name"], adapter["config"])

    prefs = db.get_prefs()
    if not prefs.get("selectedCardIds"):
        default_ids = [c["id"] for c in DEFAULT_CARDS if c.get("enabled_by_default")]
        db.set_prefs({"selectedCardIds": default_ids})
