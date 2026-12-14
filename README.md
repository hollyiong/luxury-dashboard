# Maison Lumière — Executive Intelligence Dashboard

A Power BI–style interactive dashboard for luxury retail, built on static HTML + Tailwind CDN + ECharts CDN. Runs natively on GitHub Pages with zero backend.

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



---

## 7. GitHub Pages Deployment — 6 Steps

### Step 1 — Create the repo
1. Go to **https://github.com/new**
2. Repo name: `luxury-dashboard` (or any name)
3. **Public** ✅
4. Do **not** initialize with README (we'll add all files manually)
5. Click **Create repository**

### Step 2 — Add the files
On the empty repo page, click **Add file ▾ → Create new file** for each:

| File | Source | Commit message |
|---|---|---|
| `index.html` | Section 4 above | `Add app shell + Tailwind/ECharts CDN` |
| `app.js` | Section 5 above | `Add cross-filter state machine + ECharts visuals` |
| `data.json` | Section 3 (sample) or output of `generate_data.py` | `Add synthetic dataset` |
| `generate_data.py` | Section 2 above | `Add data generator` |
| `README.md` | Section 6 above | `Add README` |

For `data.json`, you have two options:
- **Immediate test:** paste the 60-record sample from Section 3
- **Full dataset:** run `python generate_data.py` locally, then paste the result of that file into the same `data.json` on GitHub

### Step 3 — Enable GitHub Pages
1. Repo → **Settings** → left sidebar **Pages**
2. Under **Build and deployment** → **Source** → choose **Deploy from a branch**
3. **Branch** → `main` → **Folder** → `/ (root)` → **Save**
4. Wait 60–120 seconds

### Step 4 — Verify live URL
After GitHub Pages builds (usually 1 minute), refresh the repo home page — you'll see a banner:

> ✅ Your site is live at `https://<username>.github.io/luxury-dashboard/`

Click the URL. The dashboard should load with:
- Sticky header with view tabs and "Clear All Slicers"
- Slicer pills for Boutique, Date, Universe, Tier
- Executive Briefing view with insights banner, 5 KPI cards, 3 charts
- Clicking a KPI chart element (donut slice, bar, day bar) cross-filters all other visuals

### Step 5 — Test cross-filtering
1. Click a **donut slice** (e.g., *International Tourist*) → KPI cards update, daily chart narrows, universe bar reflows
2. Click a **day bar** on the daily chart → everything filters to that day
3. Click a **universe bar** → only transactions in that universe remain
4. Switch to **Boutique Manager** → click an advisor row → they filter everything
5. Switch to **Data Explorer** → search "VVIC" → all rows containing VVIC appear
6. Click **Clear All Slicers** → resets everything to default

### Step 6 — Customize (optional)
- Change **boutique targets** in `data.json → meta.boutiques`
- Change **palette** in `index.html` `tailwind.config.theme.extend.colors`
- Change **regions** in `generate_data.py` `RESIDENCIES` and rerun
- To add a **4th view**, add a section to `index.html` and add a case to `switchView` in `app.js`

---

## One-Line Architecture Recap

**Static HTML + Tailwind CDN + ECharts CDN + `fetch('data.json')` → in-memory state machine with per-visual cross-filter exclusion (`getRows(excludeKey)`) → 5 animated KPI cards + 6 ECharts visuals + 3 view switcher + searchable sortable paginated explorer + CSV export → deployed on GitHub Pages in under 2 minutes.**
