"""優惠券與信用卡回饋最佳組合試算引擎（Python 版，與 extension/shared/optimizer.js 演算法一致）。"""

from __future__ import annotations

from typing import Any

from db import domain_candidates, normalize_domain


def calculate_coupon_discount(base_price: float, deal: dict[str, Any] | None) -> float:
    """計算單張折扣碼在原價下可折抵的金額（不可超過原價，且不可為負）。"""
    if not deal or base_price <= 0:
        return 0.0

    min_spend = float(deal.get("min_spend", 0) or 0)
    if base_price < min_spend:
        return 0.0

    dtype = str(deal.get("discount_type", "fixed")).lower()
    dval = float(deal.get("discount_value", 0) or 0)
    if dval <= 0:
        return 0.0

    if dtype == "percent":
        discount = base_price * (dval / 100.0)
    else:
        discount = dval

    max_discount = deal.get("max_discount")
    if max_discount is not None:
        discount = min(discount, float(max_discount))

    discount = max(0.0, min(discount, base_price))
    return round(discount, 2)


def _domain_matches(rule_domains: list[str], target_domain: str) -> bool:
    if not rule_domains:
        return True
    target_candidates = set(domain_candidates(target_domain))
    for raw in rule_domains:
        norm_rule = normalize_domain(raw)
        if norm_rule == "*":
            return True
        if norm_rule in target_candidates:
            return True
    return False


def calculate_card_reward(amount: float, domain: str, card: dict[str, Any]) -> dict[str, Any]:
    """計算指定實付金額與商店下，單張信用卡可獲得的最高回饋金額與明細。"""
    if amount <= 0:
        return {
            "card_id": card["id"],
            "card_name": card["name"],
            "bank": card["bank"],
            "rate": 0.0,
            "reward": 0.0,
            "matched_rule": "消費金額為 0",
        }

    base_rate = float(card.get("base_rate", 0) or 0)
    best_reward = amount * base_rate
    best_rate = base_rate
    best_label = f"一般消費 {round(base_rate * 100, 2):g}%"

    for rule in card.get("rules", []):
        rule_domains = rule.get("domains") or []
        if not _domain_matches(rule_domains, domain):
            continue
        min_spend = float(rule.get("min_spend", 0) or 0)
        if amount < min_spend:
            continue
        rate = float(rule.get("rate", 0) or 0)
        reward = amount * rate
        cap = rule.get("cap")
        if cap is not None:
            reward = min(reward, float(cap))

        if reward > best_reward:
            best_reward = reward
            best_rate = rate
            best_label = str(rule.get("label") or f"指定通路 {round(rate * 100, 2):g}%")

    best_reward = round(max(0.0, best_reward), 2)
    return {
        "card_id": card["id"],
        "card_name": card["name"],
        "bank": card["bank"],
        "rate": best_rate,
        "reward": best_reward,
        "matched_rule": best_label,
    }


def rank_combinations(
    *,
    base_price: float,
    domain: str,
    deals: list[dict[str, Any]],
    cards: list[dict[str, Any]],
    selected_card_ids: list[str] | None = None,
) -> dict[str, Any]:
    """交叉計算「優惠券（含不使用） × 信用卡」所有組合，依淨實付成本由低到高排序。"""
    clean_base = max(0.0, float(base_price or 0))
    active_cards = cards
    if selected_card_ids:
        selected_set = set(selected_card_ids)
        filtered = [c for c in cards if c["id"] in selected_set]
        if filtered:
            active_cards = filtered

    # 若完全沒有任何卡片，放入一張無回饋虛擬卡確保仍可計算折扣碼結果
    if not active_cards:
        active_cards = [
            {
                "id": "no-card",
                "name": "一般付款（未選信用卡）",
                "bank": "-",
                "base_rate": 0.0,
                "rules": [],
            }
        ]

    coupon_candidates: list[dict[str, Any] | None] = [None] + list(deals)
    combinations: list[dict[str, Any]] = []

    for deal in coupon_candidates:
        if deal is None:
            coupon_code = None
            coupon_title = "不使用折扣碼（原價基準）"
            coupon_discount = 0.0
            applicable = True
        else:
            coupon_code = deal.get("code")
            coupon_title = deal.get("title", coupon_code)
            coupon_discount = calculate_coupon_discount(clean_base, deal)
            min_spend = float(deal.get("min_spend", 0) or 0)
            applicable = clean_base >= min_spend and coupon_discount > 0

        # 不滿足門檻的折扣碼不參與排序比較（仍可於前端提示原因）
        if deal is not None and not applicable:
            continue

        discounted_price = round(max(0.0, clean_base - coupon_discount), 2)

        for card in active_cards:
            reward_info = calculate_card_reward(discounted_price, domain, card)
            net_cost = round(max(0.0, discounted_price - reward_info["reward"]), 2)
            total_saved = round(max(0.0, clean_base - net_cost), 2)
            combinations.append(
                {
                    "coupon_code": coupon_code,
                    "coupon_title": coupon_title,
                    "coupon_discount": coupon_discount,
                    "discounted_price": discounted_price,
                    "card_id": reward_info["card_id"],
                    "card_name": reward_info["card_name"],
                    "bank": reward_info["bank"],
                    "card_rate": reward_info["rate"],
                    "card_reward": reward_info["reward"],
                    "card_rule": reward_info["matched_rule"],
                    "net_cost": net_cost,
                    "total_saved": total_saved,
                }
            )

    combinations.sort(
        key=lambda item: (
            item["net_cost"],
            -item["total_saved"],
            -item["coupon_discount"],
            item["card_name"],
        )
    )

    return {
        "domain": normalize_domain(domain),
        "base_price": round(clean_base, 2),
        "best": combinations[0] if combinations else None,
        "combinations": combinations,
    }
