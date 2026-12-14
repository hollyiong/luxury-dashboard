# Maison Lumière — Executive Intelligence Dashboard

This executive intelligence dashboard solves the challenge of fragmented, slow retail reporting by centralizing real-time sales pacing, client behavior, and advisor performance into a single interactive view.

A Power BI–style interactive dashboard for luxury retail, built on static HTML + Tailwind CDN + ECharts CDN. Runs natively on GitHub Pages with zero backend.

## Live Demo
https://hollyiong.github.io/luxury-dashboard/

## Live features
- **Slicers**: Boutique, Date Range, Product Universe, Client Tier + "Clear All Slicers"
- **Cross-filtering**: click a donut slice, bar, or table row to filter everything else
- **Animated KPIs**: count-up on every filter change, sparklines derived from the current filtered set
- **3 views**: Executive Briefing, Boutique Manager (funnel + channels + CA leaderboard), Data Explorer (searchable, sortable, paginated, CSV export)

## Files
- `index.html` — shell + CDN scripts + inline CSS
- `app.js` — all interactivity
- `data.json` — synthetic dataset
- `generate_data.py` — regenerate `data.json` (240 records across 30 days)

## Regenerate data
```bash
python generate_data.py
