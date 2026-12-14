"""Generate a luxury retail dataset for the GitHub Pages dashboard.
Run: python generate_data.py
Produces: data.json (~240 records: 120 transactions + 120 clienteling)
"""
import json, random
from datetime import date, timedelta

random.seed(42)

BOUTIQUES = [
    {"name": "Macau Galaxy",        "monthly_target": 4_000_000, "weight": 1.15},
    {"name": "Four Seasons Cotai",  "monthly_target": 3_200_000, "weight": 0.95},
    {"name": "Paris Montaigne",     "monthly_target": 4_500_000, "weight": 1.20},
    {"name": "Tokyo Ginza",         "monthly_target": 2_800_000, "weight": 0.85},
]

ADVISORS = {
    "Macau Galaxy":       ["A. Chan", "M. Wong"],
    "Four Seasons Cotai": ["L. Cheung", "T. Ho"],
    "Paris Montaigne":    ["C. Dubois"],
    "Tokyo Ginza":        ["H. Tanaka"],
}

TIERS       = ["VVIC", "VIC", "Repeat", "New-to-Brand"]
TIER_W      = [0.10, 0.20, 0.45, 0.25]
UNIVERSES   = ["High Jewelry", "Fine Watches", "Leather Goods", "RTW", "Fragrance & Beauty", "Accessories"]
UNIV_W      = [0.08, 0.12, 0.30, 0.20, 0.18, 0.12]
CATEGORIES  = {
    "High Jewelry":       ["Fine Jewelry"],
    "Fine Watches":       ["Watches"],
    "Leather Goods":      ["Handbags", "Small Leather Goods"],
    "RTW":                ["Ready-to-Wear"],
    "Fragrance & Beauty": ["Fragrance", "Beauty"],
    "Accessories":        ["Shoes", "Accessories"],
}
RESIDENCIES = ["Local", "Regional", "International Tourist"]
RESI_W      = [0.35, 0.30, 0.35]
CHANNELS    = ["Private Salon Appointment", "Boutique Walk-In", "Remote Pay-by-Link"]
CHAN_W      = [0.30, 0.55, 0.15]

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

end_date   = date.today()
start_date = end_date - timedelta(days=29)

# ---------- Transactions ----------
transactions = []
tx_id = 1
for offset in range(30):
    d = start_date + timedelta(days=offset)
    wd = WD_MULT[d.weekday()]
    for b in BOUTIQUES:
        n = max(1, int(1.2 * b["weight"] * wd * random.uniform(0.85, 1.15)))
        for _ in range(n):
            tier     = random.choices(TIERS, TIER_W)[0]
            universe = random.choices(UNIVERSES, UNIV_W)[0]
            category = random.choice(CATEGORIES[universe])
            residency = random.choices(RESIDENCIES, RESI_W)[0]
            channel   = random.choices(CHANNELS, CHAN_W)[0]
            advisor   = random.choice(ADVISORS[b["name"]])
            lo, hi    = PRICE_RANGE[universe]
            price     = round(random.randint(lo, hi) * TIER_MULT[tier] / 100) * 100
            units     = random.choices([1, 1, 1, 2, 2, 3])[0]
            full_price = random.choices([True, False], weights=[0.88, 0.12])[0]
            transactions.append({
                "id": f"TX-{tx_id:04d}",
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

# ---------- Clienteling (boutique-level, daily) ----------
clienteling = []
cl_id = 1
for offset in range(30):
    d = start_date + timedelta(days=offset)
    for b in BOUTIQUES:
        outreach   = random.randint(6, 16)
        booked     = random.randint(2, max(3, outreach // 3))
        completed  = random.randint(max(1, booked // 2), booked)
        converted  = random.randint(0, completed)
        clienteling.append({
            "id": f"CL-{cl_id:04d}",
            "d":  d.isoformat(),
            "b":  b["name"],
            "t":  random.choices(TIERS, TIER_W)[0],
            "out": outreach,
            "bk":  booked,
            "cm":  completed,
            "cv":  converted,
        })
        cl_id += 1

payload = {
    "meta": {
        "generated_at": date.today().isoformat(),
        "date_range":   {"start": start_date.isoformat(), "end": end_date.isoformat()},
        "boutiques":    BOUTIQUES,
        "tiers":        TIERS,
        "universes":    UNIVERSES,
        "residencies":  RESIDENCIES,
        "channels":     CHANNELS,
        "advisors":     ADVISORS,
    },
    "transactions": transactions,
    "clienteling":  clienteling,
}

with open("data.json", "w", encoding="utf-8") as f:
    json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

print(f"✓ data.json written: {len(transactions)} transactions + {len(clienteling)} clienteling records")
