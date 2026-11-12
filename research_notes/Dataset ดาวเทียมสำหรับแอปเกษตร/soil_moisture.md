# Soil Moisture for a Single Farm Point (NASA SMAP and Open Substitutes) in a React/Vercel App

Research date: 2026-11-12. Test point: lat 7.0086, lng 100.4747 (southern Thailand). Live calls were made with curl from a desktop. CORS was checked by sending `Origin: https://example.vercel.app`.

## 1. How can true SMAP (SPL3SMP_E, SPL4SMGP) be accessed for a point time series? Auth, sync/async, latency, hackathon realism

### Takeaway
True SMAP for a single point always needs an Earthdata Login (EDL) account. The cleanest route is the AppEEARS point-sample API, but it is asynchronous (submit, poll, download CSV), so it has to sit behind a serverless function plus a cache. It cannot be called directly from the browser, because the API sends no CORS headers. SMAP data is fresh: SPL3SMP_E lags about 1-2 days and SPL4SMGP about 2-4 days. Every other SMAP route is either US-only (Crop-CASMA) or needs whole HDF5 files or an account (NSIDC download, Harmony/OPeNDAP, GEE).

### Cited Findings
**AppEEARS (recommended route for true SMAP)**
- AppEEARS lists both target products, verified live with `GET /api/product` (open, no auth). Both cover 2015-03-31 to the present:
  - `SPL3SMP_E.006` (Enhanced L3 Radiometer Soil Moisture, 9000 m)
  - `SPL4SMGP.008` (Surface and Root Zone Soil Moisture, 9000 m)
  - `SPL3SMP.009` (36 km)
  - Source: [AppEEARS API product list](https://appeears.earthdatacloud.nasa.gov/api/product)
- Layer names for SPL4SMGP.008, verified live with `GET /api/product/SPL4SMGP.008`. Source: [AppEEARS SPL4SMGP.008 layers](https://appeears.earthdatacloud.nasa.gov/api/product/SPL4SMGP.008)
  - `Geophysical_Data_sm_surface`: m^3/m^3, "Top layer soil moisture (0-5 cm)"
  - `Geophysical_Data_sm_rootzone`: m^3/m^3, "Root zone soil moisture (0-100 cm)"
  - `Geophysical_Data_sm_profile`: total profile. AppEEARS metadata labels its unit "W/m^2", which is clearly a metadata error.
  - `_wetness` variants (0-1 relative saturation) and `_pctl` variants (percentile)
  - Fill value -9999
- Layer names for SPL3SMP_E.006, verified live: `Soil_Moisture_Retrieval_Data_AM_soil_moisture` (descending 6 AM pass) and `Soil_Moisture_Retrieval_Data_PM_soil_moisture_pm` (6 PM pass), plus DCA/SCA-H/SCA-V algorithm variants. The unit field is blank in AppEEARS metadata, but the product is volumetric m3/m3. — [AppEEARS SPL3SMP_E.006 layers](https://appeears.earthdatacloud.nasa.gov/api/product/SPL3SMP_E.006)
- AppEEARS auth: `POST /login` with HTTP Basic (EDL username and password) returns `{token_type:"Bearer", token, expiration}`. The token expires about 48 h after issue, and clients should re-login on HTTP 403. `POST /logout` revokes it. — [AppEEARS API docs](https://appeears.earthdatacloud.nasa.gov/api/)
- Point task: `POST /task` with this body. Success returns 202 with a `task_id`. — [AppEEARS API docs](https://appeears.earthdatacloud.nasa.gov/api/)
  `{"task_type":"point","task_name":"...","params":{"dates":[{"startDate":"MM-DD-YYYY","endDate":"MM-DD-YYYY"}],"layers":[{"product":"SPL4SMGP.008","layer":"Geophysical_Data_sm_surface"}],"coordinates":[{"latitude":7.0086,"longitude":100.4747}]}}`
- Polling and download: `GET /status/{task_id}` reports pending, processing, done or error. Then `GET /bundle/{task_id}` lists the files, and point results come as CSV. `GET /bundle/{task_id}/{file_id}` returns a 302 to a signed S3 URL that is valid for 48 h. There is no documented processing time or numeric rate limit; a 429 means slow down. Example task records show `expires_on` about 30 days after completion. — [AppEEARS API docs](https://appeears.earthdatacloud.nasa.gov/api/)
- AppEEARS CORS, verified live: `GET /api/product` returned 200 with no `Access-Control-Allow-Origin` header, and an OPTIONS preflight on `/api/task` returned 403. The browser cannot call it directly, so it must go through a serverless proxy. — live test, [AppEEARS API](https://appeears.earthdatacloud.nasa.gov/api/)

**SMAP latency, measured via the open CMR search API (no auth)**
- On 2026-11-12, the newest SPL4SMGP granule was `SMAP_L4_SM_gph_20261108T223000_Vv8013_001.h5`. It covers 2026-11-08 21:00Z and was ingested 2026-11-10, so the lag is about 2-4 days.
- The newest SPL3SMP_E granule was `SMAP_L3_SM_P_E_20261110_R19240_001.h5`, for 2026-11-10, ingested 2026-11-11. The lag is about 1-2 days.
- Source: [CMR granule search](https://cmr.earthdata.nasa.gov/search/granules.json?short_name=SPL4SMGP&sort_key=-start_date&page_size=1)
- SPL4SMGP Version 8 (DOI 10.5067/T5RUATAQREF8) is the current release. It is 3-hourly, 9 km EASE-Grid 2.0, and model-assimilated, so it is gap-free. — [NSIDC SPL4SMGP](https://nsidc.org/data/spl4smgp)

**NSIDC direct download**
- A direct file download (`data.nsidc.earthdatacloud.nasa.gov/nsidc-cumulus-prod-protected/SMAP/...`) without auth returned a 302 to `urs.earthdata.nasa.gov/oauth/authorize`, so EDL is required.
- Files are global HDF5. A point extract would mean downloading tens of MB per 3-hourly file, which is impractical in a Vercel function.
- Source: live test, [NSIDC SPL4SMGP](https://nsidc.org/data/spl4smgp)

**Crop-CASMA (USDA NASS / GMU)**
- Covers the conterminous US only. It serves SMAP L4 surface and rootzone (9 km, 3-hourly) plus 1 km products, shown as deviation from the 2015-present average.
- Delivery is through OGC WMS/WCS; no REST point API is documented.
- Not usable for Thailand.
- Sources: [USDA NASS Crop-CASMA metadata](https://www.nass.usda.gov/Research_and_Science/Cropland/metadata/metadata_cropcasma.htm); [Drought.gov Crop-CASMA](https://www.drought.gov/data-maps-tools/crop-condition-and-soil-moisture-analytics-tool-crop-casma)

### Inferences
- AppEEARS in a hackathon: workable, but the UX must be async. Submit once per plot (for example, the last 30 days). Store the `task_id` in Supabase, poll from the serverless function or a cron, then cache the parsed CSV. Do not block page load on it.
- Point tasks for a few layers and 30 days probably finish in minutes, but this is not documented (see Gaps).
- SPL3SMP_E has swath gaps. At 7°N a given 9 km cell is revisited only every ~2-3 days per pass, so a daily series will have holes. SPL4SMGP is gap-free (model plus assimilation) and also gives root-zone. For a farm "last 30 days" chart, SPL4SMGP `sm_surface` and `sm_rootzone` is the better choice. Plot daily means of the 8 three-hourly values.
- Google Earth Engine has both SMAP collections, but it needs a GEE account or Cloud project and a service account. That is heavier than AppEEARS for a hackathon. (GEE was not verified in this session.)
- Harmony/OPeNDAP subsetting can extract a point, but it needs an EDL token and is per-granule. A 30-day 3-hourly series is about 240 granule requests. (Not verified in this session.)

### Gaps
- No official typical AppEEARS processing time or numeric rate limit was found.
- I could not find whether GES DISC Hydrology Data Rods serves any SMAP variable. The documentation page returned no content, and searches found no SMAP data-rods variable list.
- Harmony point-subsetting support for SPL4SMGP v8 and Earth Engine collection IDs/latency were not verified within the tool-call budget.

## 2. Is NASA POWER (GWETTOP / GWETROOT / GWETPROF) a reasonable open substitute? Units and conversion

### Takeaway
Yes. POWER needs no key, sends CORS `*`, responds synchronously in well under a second, has about 2-3 days latency, and is NASA-branded. Its values are soil wetness, meaning relative saturation from 0 to 1, not volumetric water content. POWER documents SMAP-based volumetric parameters (SFMC, RZMC, PRMC), but in live tests they returned only fill values (-999) for every date and location tried. So GWET* is the usable POWER option today.

### Cited Findings
- Live call: `GET https://power.larc.nasa.gov/api/temporal/daily/point?parameters=GWETTOP,GWETROOT,GWETPROF&community=AG&longitude=100.4747&latitude=7.0086&start=20261001&end=20261111&format=JSON`
  - Result: HTTP 200, `access-control-allow-origin: *`.
  - Response shape: GeoJSON Feature, with values at `properties.parameter.GWETTOP = {"20261001":0.68, ...}`, using YYYYMMDD keys.
  - `header.fill_value = -999.0`, and `parameters.GWETTOP.units = "1"`.
  - The last valid day was 20261109, so 20261110 and 20261111 were -999. The lag is about 2-3 days.
  - Values for 20261109: GWETTOP 0.78, GWETROOT 0.74, GWETPROF 0.83.
  - Source: [POWER Daily API](https://power.larc.nasa.gov/api/temporal/daily/point?parameters=GWETTOP,GWETROOT,GWETPROF&community=AG&longitude=100.4747&latitude=7.0086&start=20261001&end=20261111&format=JSON)
- Definitions, from the POWER parameter manager API. Source: [POWER parameter manager](https://power.larc.nasa.gov/api/system/manager/parameters?community=AG&temporal=daily)
  - GWETTOP: "Top indicates the upper 5 cm of soil. Values range from 0 for completely dry conditions to 1 for completely saturated soil."
  - GWETROOT: root zone, "generally considered to be the upper 1 m of soil".
  - GWETPROF: surface to bedrock.
- Data source: the POWER Hydrology docs say GWET* comes from MERRA-2 (1981 onward). — [POWER Hydrology sources](https://power.larc.nasa.gov/docs/methodology/data/sources_hydrology/). This conflicts with the live response header, which reported `"sources":["GEOSIT"]` for the recent 2026 data. Near-real-time values appear to come from GEOS-IT, which POWER describes as essentially the same algorithm as MERRA-2. — [POWER methodology](https://power.larc.nasa.gov/docs/methodology/)
- POWER documents SMAP L4 volumetric parameters: SFMC (0-5 cm, m3/m3), RZMC (0-100 cm), PRMC (profile), and percentiles. They are said to be returned only in "high-resolution mode", 2015 to present, over land. — [POWER Hydrology sources](https://power.larc.nasa.gov/docs/methodology/data/sources_hydrology/)
  - The parameter manager lists SFMC, RZMC, PRMC (units "m3 m-3") and RZMC_PRCNTL, PRMC_PRCNTL.
  - `SFMC_PRCNTL` was rejected with HTTP 422, "One of your parameters is incorrect".
  - SFMC, RZMC and PRMC calls returned only -999 for Thailand in Oct-Nov 2026, all of 2025, Jan 2020, and for Iowa in Jun 2025. The header `sources` was empty.
  - Source: live tests, [POWER parameter manager](https://power.larc.nasa.gov/api/system/manager/parameters?community=AG&temporal=daily)

### Inferences
- Conversion to volumetric water content: VWC (m3/m3) ≈ wetness × porosity. In the GEOS Catchment model behind MERRA-2/GEOS-IT, wetness is the degree of saturation. The SMAP L4 `_wetness` layers use the same "relative saturation" definition (AppEEARS layer description above).
- Typical porosity is about 0.40-0.50. For the test point, 0.78 × 0.45 ≈ 0.35 m3/m3. That is the same order as the Open-Meteo ERA5-Land value of 0.42 for the same day, so the two are broadly consistent. For a UI, it is simpler and more honest to show wetness as "% saturation" (0.78 → 78%) than to fake a volumetric number.
- If the developer wants m3/m3, use the SMAP L4 `sm_surface` from AppEEARS later, or take porosity from SoilGrids. Exact Catchment-model porosity for this cell was not retrieved.
- The "high-resolution mode" needed for SFMC/RZMC is probably a POWER web-viewer option, or not yet exposed on the public point API. Do not rely on it until it returns real values.

### Gaps
- No public POWER API parameter for "high-resolution mode" was found, so I could not get non-fill SMAP values from POWER.
- The exact porosity used by MERRA-2/GEOS-IT for this grid cell was not retrieved.

## 3. Open-Meteo soil moisture variables: units, CORS, no key

### Takeaway
Open-Meteo is the easiest drop-in. It needs no key, sends CORS `*`, returns volumetric m³/m³ directly, and offers both history (ERA5-Land, about 5-day lag) and a forecast endpoint with `past_days` that covers "today" and the next days. It is model and reanalysis data, not satellite SMAP. Depth layers differ by endpoint, and on the default forecast model the top three thin layers returned identical values at this point.

### Cited Findings
- Live forecast call: `GET https://api.open-meteo.com/v1/forecast?latitude=7.0086&longitude=100.4747&hourly=soil_moisture_0_to_1cm,soil_moisture_1_to_3cm,soil_moisture_3_to_9cm,soil_moisture_9_to_27cm&past_days=30&forecast_days=1&timezone=Asia/Bangkok`
  - Result: HTTP 200 with `access-control-allow-origin: *`, `access-control-allow-methods: GET, POST, OPTIONS`, and exposed `x-ratelimit-*` headers.
  - Response shape: `{latitude:6.9947, longitude:100.48101, elevation:12, hourly_units:{soil_moisture_0_to_1cm:"m³/m³",...}, hourly:{time:[ISO...], soil_moisture_0_to_1cm:[...]}}`. The grid cell snapped to 6.9947, 100.4810.
  - Values on 2026-11-12: 0-1, 1-3 and 3-9 cm were identical (0.398-0.418); 9-27 cm was about 0.405-0.410.
  - Source: [Open-Meteo Forecast API](https://open-meteo.com/en/docs)
- The `models=gfs_seamless` request returned `null` for all soil layers at this point. The `ecmwf_ifs025` request returned the variables (the values themselves were not inspected). — live test, [Open-Meteo Forecast API](https://open-meteo.com/en/docs)
- Live archive call: `GET https://archive-api.open-meteo.com/v1/archive?latitude=7.0086&longitude=100.4747&start_date=2026-10-01&end_date=2026-11-10&daily=soil_moisture_0_to_7cm_mean,soil_moisture_7_to_28cm_mean&timezone=Asia/Bangkok`
  - Result: HTTP 200 with CORS `*`.
  - Values: 0-7 cm 0.364-0.424 m³/m³ over 2026-11-03 to 2026-11-10; 2026-11-10 was 0.419.
  - The daily API names `soil_moisture_0_to_7cm_mean` and `soil_moisture_7_to_28cm_mean` work, even though the docs page shows only display names.
  - Source: [Open-Meteo Historical API](https://open-meteo.com/en/docs/historical-weather-api)
- Historical hourly layers: `soil_moisture_0_to_7cm`, `7_to_28cm`, `28_to_100cm`, `100_to_255cm` (m³/m³). — [Open-Meteo Historical API](https://open-meteo.com/en/docs/historical-weather-api)
- Sources and lag: ERA5 is 0.25° and ERA5-Land 0.1° (~11 km), "Daily with 5 days delay". ECMWF IFS 9 km has "no delay". IFS Assimilation has a 2-day delay. — [Open-Meteo Historical API](https://open-meteo.com/en/docs/historical-weather-api)
- Keys: an API key is needed only for commercial use, via the `customer-` URL prefix. — [Open-Meteo Historical API](https://open-meteo.com/en/docs/historical-weather-api)

### Inferences
- Forecast-API layer names (0-1/1-3/3-9/9-27/27-81 cm) are the ICON/GFS-style layers. Archive names (0-7/7-28/28-100/100-255) are the ERA5 layers. The front end should handle both naming schemes, or use one endpoint consistently.
- A single forecast call with `past_days=30` (up to 92 is supported) gives the whole "recent plus 30-day" chart in one CORS request from the browser, with no serverless function needed.

### Gaps
- The exact free-tier daily call limit and license (commonly cited as 10,000 calls/day, CC BY 4.0) were not confirmed on the page fetched. Check open-meteo.com/en/terms before launch.
- Which model "best_match" selects for soil moisture at this location was not determined. The identical thin-layer values suggest a model with coarser native soil layers.

## 4. If Earthdata Login is required: how a serverless function holds the token, and what the developer must do

### Takeaway
There are two token types, and they should not be confused:
- EDL user tokens are valid 60 days, max 2 at a time.
- AppEEARS issues its own bearer token from `POST /login` with Basic auth, valid about 48 h.

AppEEARS documents only its own `/login` token. The most robust Vercel setup stores the EDL username and password as encrypted env vars, then calls AppEEARS `/login` on demand and re-logs in on 403. An EDL 60-day token is the right credential for NSIDC/Harmony/OPeNDAP downloads instead.

### Cited Findings
- EDL user tokens: generate in the EDL profile ("Generate Token"), or via `POST https://urs.earthdata.nasa.gov/api/users/token` (or `/api/users/find_or_create_token`) with Basic auth. They are valid 60 days, with "a maximum of two valid user tokens at any given time" (403 `max_token_limit` beyond that). Other endpoints:
  - `GET /api/users/tokens` lists tokens
  - `POST /api/users/revoke_token` revokes one
  - `POST /api/users/renew_token` with `Authorization: Bearer <token>` swaps it for a new one
  - Source: [EDL user token docs](https://urs.earthdata.nasa.gov/documentation/for_users/user_token)
- AppEEARS: `POST /login` (Basic auth with EDL credentials) returns a Bearer token with about 48 h expiration. Handle 403 by re-authenticating. The docs do not say that a raw EDL user token is accepted. — [AppEEARS API docs](https://appeears.earthdatacloud.nasa.gov/api/)
- NSIDC protected files redirect to EDL OAuth (`urs.earthdata.nasa.gov/oauth/authorize`) when no auth is present. — live test

### Inferences
Developer steps. These must be done by the developer; an agent must not create accounts or handle passwords:
1. Register at urs.earthdata.nasa.gov.
2. In EDL, under Applications > Authorized Apps, approve "NASA GESDISC DATA ARCHIVE" / "NSIDC" / "LP DAAC" as needed. AppEEARS usually works with just an EDL account, but this was not verified here.
3. In Vercel project settings, add `EARTHDATA_USERNAME` and `EARTHDATA_PASSWORD` (or `EARTHDATA_TOKEN` for NSIDC/Harmony) as server-only env vars. Never prefix them with `VITE_` or `NEXT_PUBLIC_`.
4. Set a calendar reminder to regenerate the EDL token before day 60, or use `renew_token`.

Function pattern (`/api/smap`):
1. On request, check the Supabase cache table `soil_moisture_cache(plot_id, source, date, sm_surface, sm_rootzone)`.
2. If stale, get an AppEEARS token (cache it in memory or KV until `expiration`), `POST /task`, store `task_id`, and return 202 with `{status:"pending"}`.
3. A Vercel Cron (or a later request) polls `/status/{id}`. When done, it fetches the CSV bundle, parses it, and upserts rows.
4. Keep each invocation short. Vercel function timeouts are limited, so never poll in a loop inside one request.

### Gaps
- I did not verify whether an EDL 60-day user token can be sent directly as `Authorization: Bearer` to AppEEARS endpoints, skipping `/login`. The docs only describe `/login`.
- AppEEARS rate limits and per-user concurrent task limits are undocumented.

## 5. Recommended tiered approach

### Takeaway
Tier 0 (ship now, no key):
- Primary series is Open-Meteo (m³/m³, browser-direct, CORS `*`): the forecast endpoint with `past_days=30` for the recent and 30-day chart, plus the archive endpoint for longer history.
- Add NASA POWER GWETTOP/GWETROOT as a second, NASA-sourced "soil wetness (% saturation)" line. It is also browser-direct with CORS `*`.

Tier 1 (later, with EDL account): true SMAP L4 (SPL4SMGP.008 `sm_surface` and `sm_rootzone`) via AppEEARS point tasks, behind a Vercel function, a cron poller and a Supabase cache. Optionally add SPL3SMP_E AM/PM observations as scatter dots.

### Cited Findings
- Open-Meteo: no key, CORS `*`, m³/m³, forecast plus ERA5-Land archive (5-day lag). — [Open-Meteo docs](https://open-meteo.com/en/docs/historical-weather-api); live tests
- POWER GWET*: no key, CORS `*`, 0-1 wetness, about 2-3 day lag. — [POWER Daily API](https://power.larc.nasa.gov/api/temporal/daily/point?parameters=GWETTOP,GWETROOT,GWETPROF&community=AG&longitude=100.4747&latitude=7.0086&start=20261001&end=20261111&format=JSON); live test
- AppEEARS supports SPL4SMGP.008 and SPL3SMP_E.006 point tasks, with EDL-based bearer auth, async tasks, and no CORS. — [AppEEARS API](https://appeears.earthdatacloud.nasa.gov/api/); live test
- SMAP latency is about 1-4 days (CMR). — [CMR](https://cmr.earthdata.nasa.gov/search/granules.json?short_name=SPL3SMP_E&sort_key=-start_date&page_size=1)

### Inferences
- Label honestly in the UI: "Soil moisture (model/reanalysis, Open-Meteo ERA5-Land/IFS)" and "Soil wetness (NASA POWER, GEOS)". Reserve "NASA SMAP satellite" for Tier 1 data only.
- Unify into a single internal shape, e.g. `{date, source, depth:"surface"|"rootzone", value, unit:"m3/m3"|"fraction"}`. Then swapping in SMAP later is a data-source change, not a UI change.
- A threshold suggestion for farm UX: surface VWC < 0.15 means dry, 0.15-0.35 adequate, > 0.40 near saturation for typical loam. Show this as a guide only, since it depends on soil texture; it is not sourced here.
- All open endpoints snap to a grid of about 9-11 km (Open-Meteo returned 6.9947, 100.4810; POWER returned 7.009, 100.475). The value represents the regional cell, not the specific plot. The UI should say so.

### Gaps
- No source was found for crop-specific soil moisture thresholds for southern Thai crops (rubber, oil palm, rice). That would need agronomy literature.
