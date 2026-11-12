# Free point/plot-level NDVI/EVI and LST APIs for a React + Vercel farm app

Test point: lat 7.0086, lng 100.4747 (Hat Yai area, Songkhla, southern Thailand). All live calls below were made on 2026-11-12 from a CLI with curl. "Verified" means I called the endpoint myself and record the actual response.

## 1. ORNL DAAC MODIS/VIIRS Land Product Subsets REST API: endpoints, limits, auth, CORS, latency

### Takeaway
This is the best fit for a hackathon. It needs no key or account, it allows CORS from any origin (it echoes the Origin header), and it returns JSON pixel values for a lat/lng. The hard limit is **10 composite dates per `/subset` call**, so a 1-year NDVI series (23 composites) takes 3 calls and a 1-year LST series (46 composites) takes 5. Each call takes about 5–20 s. Data runs through 2026-10-16 (NDVI) and 2026-10-24 (LST), about 3–4 weeks behind real time. MODIS itself ends in 2027 (see below).

### Cited Findings
- Base URL `https://modis.ornl.gov/rst/api/v1/`. Endpoints: `/products`, `/{product}/bands`, `/{product}/dates`, `/{product}/subset`, `/{product}/subsetOrder` (batch, needs `email` + `uid`, results emailed), plus fixed-site endpoints (`/sites`, `/{product}/{siteid}/subset`, `.../subsetFiltered`, `.../subsetStatistics`) — [ORNL DAAC web service docs](https://modis.ornl.gov/data/modis_webservice.html)
- The `/subset` docs say: "a limit of a maximum ten modis dates per request". `kmAboveBelow` and `kmLeftRight` must be ≤ 100 km. `subsetOrder` and fixed-site endpoints have no date limit. Choose the format with the `Accept` header (`application/json` or `text/csv`). OpenAPI UI: https://modis.ornl.gov/rst/ui/. Cite as ORNL DAAC (2018), doi:10.3334/ORNLDAAC/1600 — [ORNL DAAC web service docs](https://modis.ornl.gov/data/modis_webservice.html)
- No authentication is described. The examples are plain GETs. The page states no rate limits — [ORNL DAAC web service docs](https://modis.ornl.gov/data/modis_webservice.html)
- **Verified: the 10-date limit is enforced.** A MOD13Q1 request for A2026001–A2026300 (18 dates) returned HTTP 400 with body `"Subset time period A2026001 to A2026300 exceeds maximum subset tiles support of 10."` — live call, [modis.ornl.gov/rst/api/v1](https://modis.ornl.gov/rst/api/v1/)
- **Verified: CORS works for browser GETs.** The response carried `access-control-allow-origin: https://example.vercel.app` (it echoes the request Origin) and `vary: Origin`. An `OPTIONS` preflight returned **405 Method Not Allowed** (`allow: GET, HEAD`). A browser `fetch` must therefore be a "simple" request with no custom headers. `Accept: application/json` is CORS-safelisted, so it is fine, but adding e.g. `Authorization` or `X-*` headers would trigger a preflight that fails — live call, [modis.ornl.gov/rst/api/v1](https://modis.ornl.gov/rst/api/v1/)
- **Verified latency:** 10-date MOD13Q1 single-pixel subset took about 20 s. 9-date MOD11A2 subset took about 8 s. The `/dates` and `/bands` calls took a few seconds. The rejected request took about 5 s — live calls
- **Verified date format:** `startDate`/`endDate` take MODIS dates `AYYYYDDD` (e.g. `A2026145`). `/dates` returns both `modis_date` and `calendar_date`. MOD13Q1 dates for the point run from `A2000049` (2000-02-18) to `A2026289` (2026-10-16). MOD11A2 dates run to `A2026297` (2026-10-24) — live calls to `/MOD13Q1/dates?latitude=7.0086&longitude=100.4747` and `/MOD11A2/dates?...`
- **Verified products list** (`/products`) includes MOD13Q1, MYD13Q1, MOD11A2, MYD11A2, MOD21A2, MYD21A2, MOD09A1, MCD43A4, MOD15A2H/MCD15A2H (LAI/FPAR), MOD16A2 (ET), MOD17A2H (GPP), MCD12Q1 (land cover), MCD12Q2 (phenology), MOD14A2 (fire), VNP09A1, VNP13A1, VNP15A2H, VNP21A2, VNP22Q2, SPL3SMP_E / SPL4CMDL (SMAP soil moisture), ECO4ESIPTJPL, ECO4WUE, GEDI03/GEDI04_B, SIF005, Daymet — live call
- **Verified:** VNP21A2 (VIIRS LST) dates at this point end at A2024113 (2024-04-22), so the VIIRS LST product on this service is **not current** — live call
- **Verified MOD13Q1 bands** (from `/MOD13Q1/bands`): `250m_16_days_NDVI` and `250m_16_days_EVI` (valid -2000..10000, **fill -3000**, scale 0.0001). Also `250m_16_days_pixel_reliability` (rank 0–3, fill -1), `250m_16_days_VI_Quality` (bit field 0–65534, fill -1), `250m_16_days_composite_day_of_the_year` (1–366, fill -1), red/NIR/blue/MIR reflectance (fill -1000, scale 0.0001), and view/sun angles — live call
- **Verified MOD11A2 bands:** `LST_Day_1km` and `LST_Night_1km` (units Kelvin, valid 7500..65535, **fill 0**, scale 0.02). Also `QC_Day`/`QC_Night` (0–255), `Clear_sky_days`/`Clear_sky_nights` (fill 0), `Day_view_time` (scale 0.1 h, fill 255), `Day_view_angl` (offset -65, fill 255), `Emis_31`/`Emis_32` (scale 0.002, offset 0.49) — live call
- **Verified response shape (NDVI)** for `GET /MOD13Q1/subset?latitude=7.0086&longitude=100.4747&band=250m_16_days_NDVI&startDate=A2026145&endDate=A2026300&kmAboveBelow=0&kmLeftRight=0`:
  ```json
  {"xllcorner":"11088694.94","yllcorner":"779291.95","cellsize":231.656358264,"nrows":1,"ncols":1,
   "band":"250m_16_days_NDVI","units":"NDVI ratio - No units","scale":"0.0001",
   "latitude":7.0086,"longitude":100.4747,"header":"https://modisrest.ornl.gov/rst/api/v1/...",
   "subset":[{"modis_date":"A2026145","calendar_date":"2026-05-25","band":"250m_16_days_NDVI",
              "tile":"h27v08","proc_date":"2026163134146","data":[2678]}, ...]}
  ```
  Values for 2026-05-25 → 2026-10-16: 2678, 2160, 1858, 1852, 2004, 2360, 2316, 2039, 1964, 3046 (NDVI 0.19–0.30). `data` is a flat row-major array of nrows×ncols raw integers. Multiply by `scale`. Coordinates are in MODIS sinusoidal metres — live call
- **Verified pixel_reliability** for the same 10 dates: `3,3,3,3,1,3,3,3,3,3`. Almost every composite in the May–Oct monsoon season is flagged at the worst reliability rank (cloudy) — live call
- **Verified LST:** `MOD11A2 LST_Day_1km` for 2026-08-21 → 2026-10-24 returned `15332, 0, 0, 0, 0, 0, 0, 0, 0`. Only one valid value (15332 × 0.02 = 306.6 K = 33.5 °C), and the rest are fill (0 = no clear-sky retrieval). `MYD11A2` (Aqua) for the same period returned `0,0,0,14725,0,0,0,14992,0`, i.e. 21.4 °C and 26.7 °C. `LST_Night_1km` (Terra) returned `15005,14922,0,0,14884,14920,0,0,0` (about 24–27 °C). The dry season (Jan–Mar 2026 MOD11A2 day) was much better: `0,15054,15227,0,15229,0,0,15383,15281` (28–34.5 °C) — live calls
- Example cell sizes: MOD13Q1 cellsize 231.66 m. MOD11A2 cellsize 926.6 m — live calls

### Inferences
- Recommended call pattern from the browser (no proxy needed):
  1. `GET /MOD13Q1/dates?latitude=..&longitude=..` → take the last N `modis_date`s.
  2. Chunk into groups of ≤10 and `GET /MOD13Q1/subset?...&band=250m_16_days_NDVI&startDate=<first>&endDate=<last>&kmAboveBelow=0&kmLeftRight=0` with `Accept: application/json` and no custom headers.
  3. Make the same call for `250m_16_days_pixel_reliability` (and optionally EVI) and join by `modis_date`.
  4. Make the same calls for `MOD11A2` + `MYD11A2` `LST_Day_1km` (the last ~10 dates) and take the latest non-zero value.
  A 1-year NDVI + reliability pull is about 6 requests × ~10–20 s. Run them in parallel and **cache results in Supabase** (keyed by plot + modis_date). Data only changes every 8/16 days, so a nightly/weekly Vercel cron or a cache-on-first-view approach is appropriate. A Vercel serverless function (default timeouts about 10–60 s depending on plan) could time out on a 20 s upstream call if it chains several sequentially. Parallelise, or do it client-side.
- `kmAboveBelow=0&kmLeftRight=0` gives the single 250 m pixel containing the point. For a plot, use `kmAboveBelow=1&kmLeftRight=1` (a ~9×9 pixel window of 250 m cells) and average or select the pixels inside the plot polygon. MODIS 250 m is coarser than most smallholder plots in Thailand (typically < 1–2 ha, versus 6.25 ha per MODIS pixel), so values are "neighbourhood" vigor, not plot-specific. This is an inference from cellsize, and I did not verify Thai plot sizes.
- The test point appears to be urban/peri-urban Hat Yai (NDVI ~0.2 all season). For a demo, pick a point in a rice/rubber area so the curve looks agricultural.
- Fixed-site `subsetFiltered`/`subsetStatistics` endpoints exist but only for predefined sites, so they are not useful for arbitrary plots.

### Gaps
- No documented rate limit or fair-use policy was found. Heavy fan-out from many users could get throttled. Cache server-side.
- I did not test the `/subsetOrder` batch flow (it requires email + uid and is asynchronous, so it is not suitable for interactive use).
- Long-term availability: see the MODIS end-of-mission note in section 3. The Terra/Aqua products on this service will stop updating in 2027.

## 2. Fill values and QA handling for NDVI and LST

### Takeaway
For NDVI, drop `-3000` (fill) and keep composites with `pixel_reliability` 0 (good) or 1 (marginal). Optionally smooth or upper-envelope the series to handle cloud-depressed values. In tropical southern Thailand most monsoon composites are flagged cloudy, so smoothing and gap tolerance are mandatory. For LST, treat `0` as missing, multiply by 0.02 and subtract 273.15 for °C. Merge Terra (MOD11A2, ~10:30 local overpass) and Aqua (MYD11A2, ~13:30) and show the latest valid value with its date.

### Cited Findings
- NDVI/EVI fill = -3000, valid range -2000..10000, scale 0.0001. pixel_reliability valid range 0–3, fill -1. VI_Quality is a 16-bit field — live `/MOD13Q1/bands` call, [ORNL DAAC](https://modis.ornl.gov/rst/api/v1/MOD13Q1/bands)
- LST fill = 0, valid range 7500..65535, scale 0.02 K. Clear_sky_days fill 0 — live `/MOD11A2/bands` call, [ORNL DAAC](https://modis.ornl.gov/rst/api/v1/MOD11A2/bands)
- At the test point, 9 of 10 monsoon-season NDVI composites had reliability 3, and 8 of 9 Terra day-LST composites (Aug–Oct 2026) were fill 0 — live calls (section 1)
- The ORNL DAAC offers R/Python tutorials on time series building and quality filtering, and the community R package MODISTools — [ORNL DAAC web service docs](https://modis.ornl.gov/data/modis_webservice.html)

### Inferences
- pixel_reliability code meanings, as I recall them from the MOD13 user guide: 0 = good, 1 = marginal (useful, check other QA), 2 = snow/ice, 3 = cloudy, -1 = fill. I did not fetch this guide in this session. The LP DAAC product pages now redirect to earthdata.nasa.gov catalog pages ([MOD13Q1 catalog](https://www.earthdata.nasa.gov/data/catalog/lpcloud-mod13q1-061)), so confirm there before relying on exact semantics.
- Practical JS QA rules:
  - `ndvi = raw === -3000 ? null : raw * 1e-4`; keep if `rel in {0,1}`. If too few points remain (common in the monsoon), keep reliability-3 values but flag them "cloudy (low confidence)" in the UI. Cloud-contaminated composites bias NDVI *downward*, so a running max / upper envelope (e.g. max of a 3-composite window) or a Savitzky–Golay smoother is a reasonable cleanup.
  - `lstC = raw === 0 ? null : raw * 0.02 - 273.15`. Valid LST is clear-sky only, so a missing value usually means "cloudy that week", not "error". Fall back to the Aqua product, then to the last valid value, and show "as of <date>".
- For "recent LST" in a cloudy tropical place, MODIS 8-day LST often has gaps of 1–2 months. Consider complementing it with modelled air/surface temperature from a weather API (e.g. Open-Meteo, outside this scope) for current conditions. Use MODIS LST for historical/seasonal heat-stress context.

### Gaps
- Exact QC_Day bit decoding for MOD11A2 (bits 0–1 mandatory QA, bits 2–3 data quality, bits 6–7 LST error) is from memory, not fetched this session. Verify against the MOD11 user guide.
- I did not test MOD13Q1 `VI_Quality` bit decoding.

## 3. MODIS continuity (important for "current state, late 2026")

### Takeaway
Terra and Aqua MODIS are being retired. NASA says the platforms "will begin shutting down operations in late 2026/early 2027". Secondary/forum sources put the end of science data collection at about Feb 2027 for Terra and Sept 2027 for Aqua. Suomi-NPP VIIRS product delivery ended on 1 Nov 2026. An app built now on MOD13Q1/MOD11A2 will get a frozen time series sometime in 2027. Plan a switch to VIIRS NOAA-20/21 products (VJ1/VJ2 prefixes) or Sentinel-2.

### Cited Findings
- "In late 2026/early 2027, the Terra and Aqua platforms that carry the Moderate Resolution Imaging Spectroradiometer (MODIS) instrument will begin shutting down operations". The NASA alert was published 2 May 2025 and gives no product-specific dates — [NASA Earthdata alert](https://www.earthdata.nasa.gov/data/alerts-outages/transition-from-modis-viirs)
- LAADS DAAC says NASA plans to stop science data collection from Aqua and Terra MODIS. The page I fetched gave no dates and covers atmosphere products only, and notes the orbits are drifting (changing local overpass times) — [LAADS MODIS to VIIRS transition](https://ladsweb.modaps.eosdis.nasa.gov/learn/modis-to-viirs-transition/). A search-result summary quoted dates of Sept 2027 (Aqua) and Feb 2027 (Terra), and a Feb 2026 CAMS article cited Jan 2027 for Terra — [CAMS article](https://atmosphere.copernicus.eu/drifting-away-modis-cams-global-fire-assimilation-system). **Dates conflict across sources.**
- Suomi NPP science product delivery ceases 1 Nov 2026 — [Earthdata forum](https://forum.earthdata.nasa.gov/viewtopic.php?p=26446); continuity relies on NOAA-20 and NOAA-21 — [Earthdata blog](https://www.earthdata.nasa.gov/news/blog/transitioning-from-s-npp-viirs-omps-what-nasa-firms-users-need-know)
- USGS EROS has announced replacement work for expiring vegetation-monitoring satellite data (title only seen) — [USGS EROS news](https://www.usgs.gov/centers/eros/news/usgs-eros-teams-offer-replacement-expiring-satellite-vegetation-monitoring?page=1)

### Inferences
- The ORNL service currently lists only VNP (SNPP) VIIRS products, and VNP21A2 at this point stops in April 2024. So whether ORNL will add NOAA-20 (VJ1*) VI/LST products is unknown. Treat MODIS via ORNL as good for 2000–2026 history plus near-term demo, and use Sentinel-2 (below) for current plot-scale NDVI.

### Gaps
- Exact official end dates for MOD13Q1/MOD11A2 production, and whether ORNL subsets will add VJ113/VJ121, were not found.

## 4. Alternatives: verdicts for a hackathon

### Takeaway
(1) ORNL MODIS: no key, CORS ok, use now. (2) **Microsoft Planetary Computer: no key, CORS `*`, and a verified working pixel-value endpoint for Sentinel-2/Landsat.** This gives 10 m plot-level NDVI with only STAC search + point queries, from the browser or a Vercel function. It is the best second source. (3) Copernicus Data Space Statistical API: the best quality plot-polygon NDVI time series, but it needs a free account + OAuth client secret, so it must sit behind a Vercel serverless function (free tier 10,000 PU/month). (4) AppEEARS: Earthdata login, asynchronous jobs, not interactive. (5) Google Earth Engine: needs a registered Cloud project and a service account. Too heavy for a hackathon unless the team already has it.

### Cited Findings
- **Planetary Computer.** The STAC API and metadata are available without an account or token. Asset downloads need a SAS token, which anyone can get anonymously from the Data Authentication API. An optional subscription key gives better rate limits. Rate limiting applies "in certain cases" to limit egress — [PC SAS docs](https://planetarycomputer.microsoft.com/docs/concepts/sas) (via search summary); [PC reading STAC quickstart](https://planetarycomputer.microsoft.com/docs/quickstarts/reading-stac)
- **Verified (PC STAC search):** `POST https://planetarycomputer.microsoft.com/api/stac/v1/search` with `{"collections":["sentinel-2-l2a"],"intersects":{"type":"Point","coordinates":[100.4747,7.0086]},"datetime":"2026-09-01/2026-11-12","query":{"eo:cloud_cover":{"lt":60}}}` returned 200 with `access-control-allow-origin: *`. Items found: `S2B_MSIL2A_20261022T033809_R061_T47NPH_...` (cloud 36.5%) and `S2B_MSIL2A_20261002T033549_...` (51.6%) — live call
- **Verified (PC data API point query, no key, no SAS):** `GET https://planetarycomputer.microsoft.com/api/data/v1/item/point/100.4747,7.0086?collection=sentinel-2-l2a&item=<id>&assets=B04&assets=B08&assets=SCL` returned `{"coordinates":[100.4747,7.0086],"values":[2108.0,2243.0,10.0],"band_names":["B04_b1","B08_b1","SCL_b1"]}` in under 1 s with `access-control-allow-origin: *`. An `expression=` band-math parameter returned 400 "Unsupported band math expression" in my attempt (likely a URL-encoding or syntax issue), so compute NDVI client-side — live call
- The PC tiler is built on TiTiler/stac-fastapi — [planetary-computer-apis GitHub](https://github.com/Microsoft/planetary-computer-apis). TiTiler exposes `/point/{lon},{lat}` returning pixel values as JSON — [TiTiler STAC endpoints](https://developmentseed.org/titiler/endpoints/stac)
- **Copernicus Data Space (Sentinel Hub Statistical API).** You must register and create an OAuth client (client id + secret, the secret shown once). The same credentials work for openEO — [CDSE openEO client credentials](https://documentation.dataspace.copernicus.eu/APIs/openEO/authentication/client_credentials.html); [CDSE R package docs](https://zivankaraman.github.io/CDSE/articles/BeforeYouStart.html)
- CDSE free quota for "Copernicus General Users", Sentinel Hub APIs: 10,000 requests/month, 300 requests/min, 10,000 PU/month, 300 PU/min, reset monthly. Batch API is not available to general users — [CDSE Quotas](https://documentation.dataspace.copernicus.eu/Quotas.html)
- Statistical API request: `timeRange` + `aggregationInterval` (e.g. `"of":"P10D"`, min 1 day), `lastIntervalBehavior` SKIP/SHORTEN/EXTEND, evalscript must output `dataMask` (no-data is not auto-excluded), and mosaicking ORBIT/TILE for per-interval max. The doc example computes max monthly NDVI for a parcel — [CDSE Statistical API](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Statistical.html)
- **Verified:** the CDSE token endpoint `https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token` answers CORS preflight with the requesting origin allowed. Technically browser-callable, but that would expose the client secret, so use a serverless proxy — live call
- **AppEEARS / GEE:** requirements (Earthdata Login; GEE Cloud project registration) are from background knowledge and were not re-verified this session.

### Inferences
- Sentinel-2 via PC, a recipe for plot NDVI:
  1. STAC search (point or plot polygon, last 12 months, `eo:cloud_cover < 60`).
  2. For each item, call `/item/point/{lng},{lat}?collection=sentinel-2-l2a&item=..&assets=B04&assets=B08&assets=SCL`.
  3. Drop SCL ∈ {0 no-data, 1 saturated, 3 cloud shadow, 8/9 cloud, 10 thin cirrus}. Keep 4 vegetation, 5 bare soil, 6 water (for paddy flooding). SCL class numbers are from background knowledge.
  4. Compute NDVI = (B08 − B04)/(B08 + B04). **Caveat:** Sentinel-2 L2A from processing baseline 04.00 (Jan 2022+) carries a BOA offset of −1000. Check `s2:processing_baseline` / the reflectance offset in item properties and subtract 1000 before computing NDVI. This is from background knowledge and not verified on PC this session. In the test pixel, raw values give NDVI 0.03 and offset-corrected values give 0.06 (SCL=10 thin cirrus, i.e. a bad pixel anyway).
  Many items × 1 point call each (~0.5–1 s) is feasible in a Vercel function or the browser. Landsat (`landsat-c2-l2` collection) works the same way, with different band names and scale.
- For a plot polygon on PC, use the TiTiler `/statistics` (POST GeoJSON feature) route on the same data API to get a mean NDVI over the polygon. Not tested.
- Hackathon ranking: ORNL MODIS (history + LST, zero setup) + PC Sentinel-2 point (current 10 m NDVI, zero setup) → optionally upgrade to CDSE Statistical API behind `/api/ndvi` with the secret in Vercel env vars.

### Gaps
- No numeric anonymous rate limit was found for PC. PC terms describe "preview" status, and long-term stability of the public `/api/data/v1` endpoint is not guaranteed.
- PU cost per Statistical API request was not obtained (see the CDSE "Processing Unit" page).

## 5. Turning NDVI into crop-rotation signals

### Takeaway
Use simple threshold and phenology rules on the cleaned series. NDVI level gives vigor. Sustained low NDVI (< ~0.2–0.3) between peaks marks fallow or bare soil. Rise → peak → fall cycles mark seasons (count of peaks per year = cropping intensity). Compare the current value with the same date in prior years for anomaly alerts. MCD12Q2 (MODIS land-cover dynamics/phenology) on the same ORNL service can provide green-up and senescence dates directly.

### Cited Findings
- ORNL lists `MCD12Q2` (land-cover dynamics/phenology), `MCD12Q1` (land cover), `MOD15A2H` (LAI/FPAR), `MOD17A2H` (GPP) and `MOD16A2` (ET) as subsettable products. These are useful companion layers for vigor and season detection — live `/products` call, [ORNL DAAC](https://modis.ornl.gov/rst/api/v1/products)
- The CDSE Statistical API example computes max monthly NDVI per parcel. Monthly-max compositing is a standard way to suppress cloud in NDVI time series — [CDSE Statistical API](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Statistical.html)

### Inferences (heuristics, not source-verified; tune per crop)
- **Vigor score:** compare the latest clean NDVI with (a) the plot's own historical mean for the same composite DOY (z-score or % of normal) and (b) peak NDVI of the current season. Rough bands: < 0.2 bare/water/urban, 0.2–0.4 sparse/early growth or stressed, 0.4–0.6 moderate, > 0.6 dense healthy canopy (rubber/oil palm/mature rice often 0.7–0.85).
- **Fallow detection:** two or more consecutive clean composites with NDVI < ~0.25–0.3 and no rise means fallow or bare. For paddy rice, the flooding/transplanting phase shows a dip (NDVI low, water in SCL/LSWI). Flooding plus low NDVI followed by a rapid rise is a classic rice signature.
- **Season detection:** smooth the series, find local maxima above ~0.5 separated by ≥ ~60 days. Season start is where NDVI crosses e.g. 20% of the (peak − base) amplitude going up, and end is where it crosses going down. Peaks/year = 1 (single crop), 2 (double rice), etc. Perennials (rubber, oil palm, common in southern Thailand) show flat-high NDVI with no deep troughs. Flag "perennial – rotation N/A".
- **Rotation suggestions:** use detected harvest date + fallow length + last-season peak (a vigor proxy for nutrient draw) to suggest the next crop window (e.g. legume after rice when a fallow window of ≥ 60–90 days is detected in the dry season). Pair with LST: high day LST (> ~35 °C) during a planned window flags heat-stress risk.
- MODIS 16-day/250 m is good enough to detect seasons and fallow at landscape scale. Sentinel-2 5-day/10 m is needed for small individual plots.

### Gaps
- No agronomic source was fetched for Thai-crop-specific NDVI thresholds. The values above are generic heuristics and should be calibrated or labelled as such in the app.
