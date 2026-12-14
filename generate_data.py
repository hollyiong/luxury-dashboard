"""Generate luxury retail data from 2024-01-01 to 2026-12-15.

Run: python generate_data.py
Output: data.json (~10,800 records, ~1.6 MB)

Features:
- 3-year span for YoY analysis (2025 vs 2024, 2026 vs 2025)
- Seasonal patterns: CNY, Q4 peak, Golden Week, summer slowdown
- Boutique-specific annual growth (Macau Galaxy fastest, Tokyo Ginza slowest)
- Tier mix evolution: VVIC share grows ~2pp per year
- Boutique targets held constant (represents 2026 baseline)
"""
import json
import random
from datetime import date, timedelta

random.seed(42)

BOUTIQUES = [
    {"name": "Macau Galaxy",        "monthly_target": 4_000_000, "weight": 1.15, "growth": 1.10},
    {"name": "Four Seasons Cotai",  "monthly_target": 3_200_000, "weight": 0.95, "growth": 1.08},
    {"name": "Paris Montaigne",     "monthly_target": 4_500_000, "weight": 1.20, "growth": 1.06},
    {"name": "Tokyo Ginza",         "monthly_target": 2_800_000, "weight": 0.85, "growth": 1.04},
]

ADVISORS = {
    "Macau Galaxy":       ["A. Chan", "M. Wong"],
    "Four Seasons Cotai": ["L. Cheung", "T. Ho"],
    "Paris Montaigne":    ["C. Dubois"],
    "Tokyo Ginza":        ["H. Tanaka"],
}

TIERS       = ["VVIC", "VIC", "Repeat", "New-to-Brand"]
UNIVERSES   = ["High Jewelry", "Fine Watches", "Leather Goods", "RTW", "Fragrance & Beauty", "Accessories"]
UNIV_WEIGHTS = [0.08, 0.12, 0.30, 0.20, 0.18, 0.12]
CATEGORIES  = {
    "High Jewelry":       ["Fine Jewelry"],
    "Fine Watches":       ["Watches"],
    "Leather Goods":      ["Handbags", "Small Leather Goods"],
    "RTW":                ["Ready-to-Wear"],
    "Fragrance & Beauty": ["Fragrance", "Beauty"],
    "Accessories":        ["Shoes", "Accessories"],
}
RESIDENCIES = ["Local", "Regional", "International Tourist"]
RESI_WEIGHTS = [0.35, 0.30, 0.35]
CHANNELS    = ["Private Salon Appointment", "Boutique Walk-In", "Remote Pay-by-Link"]
CHAN_WEIGHTS = [0.30, 0.55, 0.15]

PRICE_RANGE = {
    "High Jewelry":       (80_000, 500_000),
    "Fine Watches":       (40_000, 300_000),
    "Leather Goods":      (8_000, 45_000),
    "RTW":                (6_000, 35_000),
    "Fragrance & Beauty": (1_200, 5_500),
    "Accessories":        (3_000, 18_000),
}

TIER_MULT = {"VVIC": 1.8, "VIC": 1.3, "Repeat": 1.0, "New-to-Brand": 0.7}
WD_MULT   = {0: 0.75, 1: 0.75, 2: 0.85, 3: 0.95, 4: 1.15, 5: 1.35, 6: 1.20}

START = date(2024, 1, 1)
END   = date(2026, 12, 15)
DEFAULT_VIEW_DAYS = 90  # initial date filter when dashboard loads


def seasonal_mult(d: date) -> float:
    """Seasonal multiplier: Q4 holiday peak, Lunar New Year, Golden Week, summer dip."""
    m = d.month
    if m == 12: return 1.40   # Christmas + NYE
    if m == 11: return 1.25   # Pre-holiday gifting
    if m == 10: return 1.15   # Golden Week
    if m == 2:  return 1.20   # Lunar New Year
    if m == 1:  return 1.10   # CNY lead-up
    if m in (7, 8): return 0.85  # summer slowdown
    return 1.0


def tier_weights_for_year(year: int) -> list:
    """VVIC share grows ~2pp per year; New-to-Brand shrinks proportionally."""
    base = [0.10, 0.20, 0.45, 0.25]  # VVIC, VIC, Repeat, New-to-Brand
    shift = (year - 2024) * 0.02     # +2pp/year
    return [
        base[0] + shift,
        base[1] + shift * 0.5,
        base[2] - shift * 1.0,
        base[3] - shift * 0.5,
    ]


def boutique_growth_factor(d: date, b: dict) -> float:
    """Boutique-specific annual growth, compounded from 2024."""
    years_elapsed = d.year - 2024
    return b["growth"] ** years_elapsed


def generate():
    transactions = []
    clienteling = []
    tx_id = 1
    cl_id = 1

    d = START
    while d <= END:
        wd = WD_MULT[d.weekday()]
        season = seasonal_mult(d)

        for b in BOUTIQUES:
            growth = boutique_growth_factor(d, b)
            n = max(1, int(1.2 * b["weight"] * wd * season * growth))

            for _ in range(n):
                tier = random.choices(TIERS, tier_weights_for_year(d.year))[0]
                universe = random.choices(UNIVERSES, UNIV_WEIGHTS)[0]
                category = random.choice(CATEGORIES[universe])
                residency = random.choices(RESIDENCIES, RESI_WEIGHTS)[0]
                channel = random.choices(CHANNELS, CHAN_WEIGHTS)[0]
                advisor = random.choice(ADVISORS[b["name"]])

                lo, hi = PRICE_RANGE[universe]
                price = round(random.randint(lo, hi) * TIER_MULT[tier] / 100) * 100
                units = random.choices([1, 1, 1, 2, 2, 3])[0]
                full_price = random.choices([True, False], weights=[0.88, 0.12])[0]

                transactions.append({
                    "id": f"TX-{tx_id:05d}",
                    "d":  d.isoformat(),
                    "b":  b["name"],
                    "t":  tier,
                    "r":  residency,
                    "u":  universe,
                    "c":  category,
                    "a":  advisor,
                    "ch": channel,
                    "q":  units,
                    "p":  int(price),
                    "rev": int(price * units),
                    "fp": bool(full_price),
                })
                tx_id += 1

            # Daily clienteling activity per boutique
            outreach = random.randint(6, 16)
            booked = random.randint(2, max(3, outreach // 3))
            completed = random.randint(max(1, booked // 2), booked)
            converted = random.randint(0, completed)

            clienteling.append({
                "id": f"CL-{cl_id:05d}",
                "d":  d.isoformat(),
                "b":  b["name"],
                "t":  random.choices(TIERS, tier_weights_for_year(d.year))[0],
                "out": outreach,
                "bk":  booked,
                "cm":  completed,
                "cv":  converted,
            })
            cl_id += 1

        d += timedelta(days=1)

    # Compute actual min/max dates from generated transactions
    actual_start = min(t["d"] for t in transactions)
    actual_end   = max(t["d"] for t in transactions)

    # Default view: last N days from END
    default_end   = END
    default_start = default_end - timedelta(days=DEFAULT_VIEW_DAYS - 1)

    # Year-by-year summary for QA
    by_year = {}
    for t in transactions:
        y = t["d"][:4]
        by_year.setdefault(y, {"tx": 0, "rev": 0})
        by_year[y]["tx"] += 1
        by_year[y]["rev"] += t["rev"]

    payload = {
        "meta": {
            "generated_at": date.today().isoformat(),
            "date_range": {"start": actual_start, "end": actual_end},
            "default_range": {"start": default_start.isoformat(), "end": default_end.isoformat()},
            "boutiques": BOUTIQUES,
            "tiers": TIERS,
            "universes": UNIVERSES,
            "residencies": RESIDENCIES,
            "channels": CHANNELS,
            "advisors": ADVISORS,
            "record_counts": {
                "transactions": len(transactions),
                "clienteling": len(clienteling),
            },
        },
        "transactions": transactions,
        "clienteling": clienteling,
    }

    with open("data.json", "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    # Summary report
    print(f"✓ data.json written")
    print(f"  Transactions:  {len(transactions):,}")
    print(f"  Clienteling:   {len(clienteling):,}")
    print(f"  Date range:    {actual_start} → {actual_end}")
    print(f"  Default view:  {default_start.isoformat()} → {default_end.isoformat()}")
    print()
    print("  Year-over-year summary:")
    for y in sorted(by_year):
        d = by_year[y]
        print(f"    {y}: {d['tx']:,} tx, ${d['rev']/1e6:,.1f}M revenue")


if __name__ == "__main__":
    generate()
