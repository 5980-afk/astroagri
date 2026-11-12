# Soil property APIs and crop knowledge datasets for a Thailand crop-rotation planner

Research date: 2026-11-12. Example point: lat 7.0086, lng 100.4747 (Hat Yai, Songkhla).

## 1. ISRIC SoilGrids v2.0 REST API: endpoint, codes, units, limits, status, CORS, live test

### Takeaway
SoilGrids v2.0 is free, needs no key, sends `access-control-allow-origin: *`, and answered live on 2026-11-12. Two problems: ISRIC still calls it beta, with a 5 calls/min fair-use cap and no uptime guarantee, and the ISRIC FAQ currently says the service is "temporarily paused". The exact Hat Yai coordinate returned **all nulls** because it is masked (urban). Rural points 5-10 km away returned full data. The app must handle nulls and outages, and should cache results per field instead of calling SoilGrids from every client.

### Cited Findings
- Endpoint (verified live): `GET https://rest.isric.org/soilgrids/v2.0/properties/query?lon={lng}&lat={lat}&property=...&depth=...&value=mean`. `property`, `depth` and `value` can be repeated. Default properties: bdod, cec, cfvo, clay, nitrogen, ocd, ocs, phh2o, sand, silt, soc, wv0010, wv0033, wv1500. Default depths: 0-5cm, 5-15cm, 15-30cm, 30-60cm, 60-100cm, 100-200cm (0-30cm for ocs). Values: Q0.05, Q0.5, Q0.95, mean, uncertainty. — [SoilGrids OpenAPI spec](https://rest.isric.org/soilgrids/v2.0/openapi.json); Swagger UI at [rest.isric.org/soilgrids/v2.0/docs](https://rest.isric.org/soilgrids/v2.0/docs)
- A second endpoint returns the WRB soil class with probabilities: `GET /soilgrids/v2.0/classification/query?lon=&lat=&number_classes=N`. Live result at lon 100.40, lat 7.05: `Acrisols 65%, Cambisols 7%, Ferralsols 5%`. — [OpenAPI spec](https://rest.isric.org/soilgrids/v2.0/openapi.json) (live call 2026-11-12)
- Units and conversion factors, taken from the `unit_measure` block in the live response. Divide the API integer by `d_factor`:
  | code | mapped unit (API) | d_factor | target unit |
  |---|---|---|---|
  | phh2o | pH*10 | 10 | pH |
  | soc | dg/kg | 10 | g/kg |
  | nitrogen | cg/kg | 100 | g/kg |
  | clay / sand / silt | g/kg | 10 | % |
  | cec | mmol(c)/kg | 10 | cmol(c)/kg |
  | bdod | cg/cm³ | 100 | kg/dm³ (g/cm³) |
  — [live API response, rest.isric.org](https://rest.isric.org/soilgrids/v2.0/properties/query?lon=100.4747&lat=7.0086&property=phh2o&depth=0-5cm&value=mean)
- **Live test, exact point 7.0086 / 100.4747:** HTTP 200 in about 4.3 s, but `mean: null` for every property and depth. This is consistent with an urban or no-data mask over Hat Yai city. — [live call](https://rest.isric.org/soilgrids/v2.0/properties/query?lon=100.4747&lat=7.0086&property=phh2o&value=mean)
- **Live test, rural points nearby (0-5 cm mean):**
  - lon 100.40 / lat 7.05: pH 5.3, SOC 36.3 g/kg, N 3.59 g/kg, clay 16.0%, sand 61.6%, silt 22.5%, CEC 11.4 cmol(c)/kg. That is a sandy loam.
  - lon 100.55 / lat 6.95: pH 5.1, SOC 30.2 g/kg, N 3.61 g/kg, clay 20.9%, sand 55.8%, silt 23.2%, CEC 11.2. That is a sandy clay loam.
  — [live calls](https://rest.isric.org/soilgrids/v2.0/properties/query?lon=100.40&lat=7.05&property=phh2o&value=mean)
- CORS headers returned: `access-control-allow-origin: *`, `Access-Control-Allow-Methods: GET, PUT, POST, DELETE, PATCH, OPTIONS`. No auth header was needed, so browser-side fetch works. — live call (response headers, 2026-11-12)
- Fair use: "Fair use is defined as 5 API calls per 1 minute period". The API "is still under active development (beta stage)". "Occasional issues and downtimes may occur", and the service "does not come with a guarantee of uptime or any other types of support." — [rest.isric.org entry page](https://rest.isric.org/)
- The ISRIC FAQ says ISRIC "decided to temporarily pause the service", with no timeline. It recommends WCS for map subsets, WebDAV for full global VRT maps (about 5 GB per map), and Google Earth Engine community datasets for anyone needing stability beyond one-off queries. — [SoilGrids FAQ: access](https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_02.html). **This contradicts the live calls**, which succeeded on 2026-11-12. The FAQ notice may be stale, or the service may be intermittent.
- A user on the global-soil-information forum asked about bulk use (10k-30k points) because 5 calls/min is far too low. — [Google Group thread](https://groups.google.com/g/global-soil-information/c/EA3bFY4QOtY)

### Inferences
- Request all needed properties in **one** call, as was done here (8 properties × 3 depths in a single request). That stays within 5 calls/min per field lookup. Cache the result in Supabase keyed by a rounded lat/lng (SoilGrids resolution is 250 m). Proxy the call through a server or edge function so that many users do not share and exceed the fair-use cap from client IPs.
- If a point returns null (urban, water or mask), retry at the plot centroid, or sample a few points about 250-500 m away and take the first non-null one.
- Keep a fallback: a pre-extracted Thailand raster subset via WCS, or GEE, for the farm regions served.
- **USDA texture class from sand/silt/clay %** (the standard USDA triangle rules, as used by most code implementations; not separately sourced in this session), checked in this order:
  - sand: silt + 1.5·clay < 15
  - loamy sand: silt + 1.5·clay ≥ 15 and silt + 2·clay < 30
  - sandy loam: (clay 7-20 and sand > 52 and silt + 2·clay ≥ 30) or (clay < 7 and silt < 50 and silt + 2·clay ≥ 30)
  - loam: clay 7-27, silt 28-50, sand ≤ 52
  - silt loam: (silt ≥ 50 and clay 12-27) or (silt 50-80 and clay < 12)
  - silt: silt ≥ 80 and clay < 12
  - sandy clay loam: clay 20-35, silt < 28, sand > 45
  - clay loam: clay 27-40, sand 20-45
  - silty clay loam: clay 27-40, sand ≤ 20
  - sandy clay: clay ≥ 35, sand > 45
  - silty clay: clay ≥ 40, silt ≥ 40
  - clay: clay ≥ 40, sand ≤ 45, silt < 40

  For the app, collapse these into 3 buckets: **light** (sand, loamy sand, sandy loam), **medium** (loam, silt loam, silt, sandy clay loam, clay loam), **heavy** (silty clay loam, sandy clay, silty clay, clay). These buckets match ECOCROP's "light / medium / heavy" texture vocabulary (see section 4).

### Gaps
- Could not confirm the USDA triangle thresholds against a primary USDA URL in this session. Verify them against the USDA NRCS Soil Survey Manual / NSSH texture triangle before shipping.
- No official statement says when the "pause" started or ended. Monitor ISRIC news before launch.
- The SoilGrids property-to-unit table on docs.isric.org was not fetched. The units above come from the live API's `unit_measure` block, which is authoritative for the API itself.

## 2. Mapping SoilGrids to a 0-100 soil-health score and N/P/K-style indicators

### Takeaway
SoilGrids provides pH, SOC, total N, CEC, texture, bulk density and water-retention layers. It has **no phosphorus or potassium** layers. Show P and K as "unavailable / needs soil test", or at most as a clearly labelled CEC-based "nutrient-holding capacity" proxy. Never present them as measured P or K.

### Cited Findings
- The full SoilGrids property list (bdod, cec, cfvo, clay, nitrogen, ocd, ocs, phh2o, sand, silt, soc, wv0010, wv0033, wv1500) has no P or K variable. — [SoilGrids OpenAPI spec](https://rest.isric.org/soilgrids/v2.0/openapi.json)
- Nitrogen is reported as **total N** (cg/kg → g/kg), not plant-available N. — [live API unit_measure](https://rest.isric.org/soilgrids/v2.0/properties/query?lon=100.40&lat=7.05&property=nitrogen&value=mean)
- Sample values near Hat Yai: pH 5.1-5.3, SOC 30-36 g/kg, N about 3.6 g/kg, CEC about 11 cmol(c)/kg. — live calls above

### Inferences (proposed scoring, a design choice and not from a standard)
- Proposed sub-scores, each 0-100, using the 0-30 cm depth-weighted mean (weights 5/30, 10/30, 15/30):
  - **pH score**: 100 at pH 6.0-7.0, falling linearly to 0 at pH 4.5 and 8.5. Better still, score against each crop's ECOCROP optimal range (section 4).
  - **SOC score**: 0 at 5 g/kg, 100 at 20 g/kg or more. Tropical upland soils often fall below 10 g/kg. SoilGrids values above 30 g/kg here may be overestimates.
  - **Total-N score**: 0 at 0.5 g/kg, 100 at 2 g/kg or more.
  - **CEC score**: 0 at 3 cmol(c)/kg, 100 at 25 or more.
  - **Texture score**: medium (loam-type) 100, light 60, heavy 70.
  - **Composite**: weighted sum, for example pH 25%, SOC 25%, N 20%, CEC 20%, texture 10%.
- Label N/P/K indicators as "N (total, modelled)", "P: not available", "K: not available. CEC is shown as nutrient-holding capacity". Thai LDD soil-series descriptions (section 3) do contain fertility classes per series and could feed a P/K qualitative label if obtained.
- SoilGrids is a 250 m machine-learning prediction with large uncertainty in data-sparse tropics. Show `uncertainty`, or the Q0.05-Q0.95 range, and say "estimated".

### Gaps
- No peer-reviewed standard for a SoilGrids-only "soil health index" was found in this session. The thresholds above are heuristic and need agronomist review.
- Validation of SoilGrids accuracy for southern Thailand was not researched.

## 3. Thailand sources: LDD soil maps/series, DOA, data.go.th, OAE, and what is programmatically accessible

### Takeaway
LDD publishes soil-series and soil-group datasets through its own CKAN catalog (lddcatalog.ldd.go.th). No documented public REST API or WMS endpoint for LDD soil maps was found. Treat LDD as a source of **downloadable / static** data (62 soil groups, soil-series descriptions) rather than a live per-coordinate API. No official, machine-readable Thai crop calendar was found either.

### Cited Findings
- LDD CKAN dataset "soil series descriptions" (ldd_11_01): morphology, physical, chemical and mineral properties of soil series. Coverage is down to tambon level, updated every 10 years, maintained by the Soil Survey & Soil Resources Research Division. — [lddcatalog ldd_11_01](https://lddcatalog.ldd.go.th/en/dataset/ldd_11_01)
- LDD "soil groups" dataset (oss01): 62 soil groups derived from 1:25,000 surveys, intended for land-use and agricultural planning. — [lddcatalog oss01](https://lddcatalog.ldd.go.th/en/dataset/oss01); data-governance sheet [DataSet_1.pdf](https://www.ldd.go.th/DataGovernance/PDF/DataSet_1.pdf)
- LDD soil products: a national soil map at 1:1,000,000, provincial soil-series maps, and a GIS national map at 1:1,200,000 (2002). — [LDD Soil survey and classification](https://www.ldd.go.th/museum/eng-data5.html); [LDD Soil Information Services](https://www.ldd.go.th/Eng-detail/Soi_Survey/Soil%20Information%20Services.htm)
- data.go.th does host WMS layers from other agencies, for example the Department of Lands public-land parcel WMS. That is DOL, not LDD. — [data.go.th nsl-dol](https://data.go.th/en/dataset/nsl-dol)
- data.go.th also lists a Thailand soil-moisture dataset ("ข้อมูลความชื้นในดินของประเทศไทย"). — [dev.data.go.th fundamental-01](https://dev.data.go.th/en/dataset/fundamental-01)
- Search found **no documented LDD WMS or API URL**. — search results summarised; see [LDD Thai pedon page](https://www.ldd.go.th/EFiles_project/IT-GIS/Data/EThaipedon.htm)
- Thai green-manure context: LDD runs a sunn hemp green-manure programme and recommends 31.25 kg/ha of seed. — [WOCAT: Planting sunn hemp as green manure](https://qcat.wocat.net/mn/summary/4336/?as=html)
- Crop calendar, OAE / provincial documents: field maize is usually one rainy-season crop ("รุ่น 1 ฤดูฝน") in non-irrigated areas such as Kanchanaburi. A second dry-season crop ("รุ่น 2 ฤดูแล้ง") exists in some areas. — [OPSMOAC provincial documents](https://www.opsmoac.go.th/technology-files-401291791797)
- FAO GIEWS (brief of 23 Jan 2026): main paddy is mostly rainfed (about 80% of output) and harvested by end of January. Secondary paddy is mostly irrigated (about 20%). Main maize harvest finished in Oct 2025, and second-season maize was maturing in January. No sowing months were given. — [FAO GIEWS Thailand country brief](https://www.fao.org/giews/countrybrief/country.jsp?code=THA)

### Inferences
- Practical approach: download the LDD soil-group or series descriptions once, if the CKAN resources are public, and embed a lookup of series → pH / fertility / drainage class. Use SoilGrids for per-coordinate values. A spatial join to LDD polygons would require obtaining the shapefile, which may need a formal request.
- Planting months for the static table need a manual Thai source: DOA (กรมวิชาการเกษตร) crop "เอกสารวิชาการ", or OAE (สศก.) crop calendars. No API exists.

### Gaps
- Did not open the lddcatalog resources to check whether shapefile, CSV or WMS resources are publicly downloadable and under what licence.
- Department of Agriculture (DOA) crop recommendation pages were not reached in this session. No programmatic DOA dataset was found.
- data.go.th search for crop-calendar datasets was not completed.

## 4. Crop parameters for the static ranking table

### Takeaway
Use **FAO-56** for growing period and Kc, **FAO ECOCROP** (via the OpenCLIM CSV copy, or the GAEZ ECOCROP portal) for optimal and absolute pH, rainfall range, texture and crop-cycle days, and Thai/Asian agronomy studies for legume N. Seasonal water requirement in mm is only verified here for maize (500-800 mm, FAO). Other mm values must be confirmed from the FAO crop-information pages.

### Cited Findings

**Table A. ECOCROP parameters** (source: EcoCrop_DB.csv in [OpenCLIM/ecocrop](https://github.com/OpenCLIM/ecocrop), a third-party copy of FAO ECOCROP; FAO portal: [FAO ECOCROP / GAEZ](https://www.fao.org/land-water/resources/tools/databases/ecocrop/en)).

Rainfall here is **annual rainfall** suitability (mm/yr), not crop water requirement. Texture vocabulary is light / medium / heavy / organic.

| Crop (scientific) | Cycle days (GMIN-GMAX) | pH optimal | pH absolute | Rain optimal mm/yr | Rain absolute mm/yr | Texture optimal | Texture absolute | Drainage optimal |
|---|---|---|---|---|---|---|---|---|
| Maize (Zea mays ssp. mays) | 65-365 | 5.0-7.0 | 4.5-8.5 | 600-1200 | 400-1800 | medium, organic | heavy, medium, light | well |
| Cassava (Manihot esculenta) | 180-365 | 5.5-8.0 | 4.0-9.0 | 1000-1500 | 500-5000 | medium, light | heavy, medium, light, organic | well |
| Rice (Oryza sativa ssp. indica) | 80-200 | 5.0-8.0 | 3.5-9.0 | 1500-2000 | 1000-4000 | heavy, medium, light | heavy, medium, light | poorly (saturated) |
| Sugarcane (Saccharum officinarum) | 210-365 | 5.0-8.0 | 4.5-9.0 | 1500-2000 | 1000-5000 | (blank) | (blank) | (blank) |
| Soybean (Glycine max) | 75-180 | 5.5-6.5 | 4.5-8.4 | 600-1500 | 450-1800 | medium, organic | heavy, medium, light | well |
| Sunn hemp (Crotalaria juncea) | 60-160 | 6.0-7.0 | 5.0-8.4 | 500-1500 | 200-4300 | medium | medium, light | well |
| Jack bean (Canavalia ensiformis) | 80-300 | 5.0-6.0 | 4.3-8.0 | 800-2000 | 600-4300 | heavy, medium, light, organic | heavy, medium, light | well |
| Sorghum (Sorghum bicolor) | 90-300 | 5.5-7.5 | 5.0-8.0 | 400-600 | 300-700 | heavy, medium | wide | well |
| Mung bean (Vigna radiata) | 50-120 | 5.5-6.2 | 4.3-8.3 | 650-900 | 500-1250 | medium, organic | heavy, medium, light | well |

ECOCROP also lists sunn hemp as tolerating light frost (KTMP -1 °C). This is irrelevant for Thailand.

**Table B. FAO-56 growing period and crop coefficients** (Tables 11 and 12) — [FAO-56 Ch. 6](https://www.fao.org/4/x0490e/x0490e0b.htm)

| Crop | Total days (FAO-56 region closest to Thailand) | Kc mid | Kc end |
|---|---|---|---|
| Maize (grain) | 125 (Nigeria humid, June; India dry/cool, Oct) | 1.20 | 0.60-0.35 |
| Cassava | 210 (yr 1), 360 (yr 2), tropical rainy-season planting | 0.80 / 1.10 | 0.30 / 0.50 |
| Rice | 150-180 (Tropics) | 1.20 | 0.90-0.60 |
| Sugarcane | 480 virgin / 320 ratoon (Tropics); 405 / 280 (low latitudes) | 1.25 | 0.75 |
| Soybean | 85 (Tropics, Dec) | 1.15 | 0.50 |
| Sorghum (grain) | 130-140 | 1.00-1.10 | 0.55 |
| Mung bean (as "green gram, cowpeas") | 110 (Mediterranean) | 1.05 | 0.60 fresh / 0.35 dry |
| Sunn hemp, jack bean | not in FAO-56 | n/a | n/a |

Cassava Kc ini is 0.3, sugarcane Kc ini 0.40, and rice Kc ini 1.05 (1.00-1.20 depending on climate). The other Kc ini values sit in an image and were not extracted.

**Seasonal water requirement**
- Maize: 500-800 mm per season for a medium-maturity grain crop, plus conveyance losses. Flowering is the most water-sensitive stage, and waterlogging at flowering can cut yield 50% or more. — [FAO crop information: maize](https://www.fao.org/land-water/databases-and-software/crop-information/maize/fr/); also [SSWM crop selection (citing FAO 1986)](https://sswm.info/water-nutrient-cycle/water-sources/hardwares/conservation-soil-moisture/crop-selection)
- The SSWM factsheet tabulates water requirement per growing period for multiple crops, citing FAO 1986 (Irrigation Water Management Training Manual 3). It is the quickest single citable table for the other crops. — [SSWM crop selection](https://sswm.info/water-nutrient-cycle/water-sources/hardwares/conservation-soil-moisture/crop-selection)

**Legume N fixation / N accumulation**
- Global: soybean fixes about 16.4 Tg N/yr, about 77% of the N fixed by crop legumes. — [Herridge, Peoples & Boddey 2008, Plant and Soil 311:1-18](https://rune.une.edu.au/web/handle/1959.11/16181)
- Green manures in rice-based systems accumulated 2-324 kg N/ha. Crotalaria juncea accumulated up to 169 kg N/ha in 45 days, and Sesbania cannabina 225 kg N/ha. These figures are cited in a Thai review; the original 1992 study was not accessed. — [Thai review via search, li01.tci-thaijo.org](https://li01.tci-thaijo.org/index.php/anres/article/download/243580/166221/836782)
- Thai trial (Suriyapan 1998): soil N increase ranked jack bean 11.41 > cowpea 10.75 > sunn hemp 10.43 > sesbania 9.96 kg N/rai. That is about 71 / 67 / 65 / 62 kg N/ha (1 ha = 6.25 rai). These are soil N gains, not total fixation. — [Green manures in NE Thailand (AGRIS)](https://agris.fao.org/search/ru/records/6471d43577fd37171a703d22); [CMU J.](https://www.thaiscience.info/Journals/Article/CMUJ/10887432.pdf)
- Jack bean (Canavalia ensiformis) biomass reached 13.67 t/ha in a Thai paddy trial. — [ANRES (tci-thaijo)](https://li01.tci-thaijo.org/index.php/anres/article/download/243063/165872/834804)
- Dry-season legumes after paddy rice in NE Thailand were evaluated for native-rhizobium N fixation. — [Experimental Agriculture](https://core-prod.cambridgecore.org/core/journals/experimental-agriculture/article/dryseason-legume-forages-to-follow-paddy-rice-in-ne-thailand-i-species-evaluation-and-effectiveness-of-native-rhizobium-for-nitrogen-fixation/6C3534CD8EA0165203FD7EF3183B9F11)

### Inferences
- Suggested app values for the N credit per legume crop, as conservative "net N left for the next crop": sunn hemp 60-100 kg N/ha (if incorporated at flowering, about 45-60 days), jack bean 60-100 kg N/ha, soybean and mung bean much lower when the grain is harvested, roughly 0-40 kg N/ha net, because most fixed N leaves with the grain. The soybean and mung bean figures are an inference from the agronomic principle, not a cited number. Verify them.
- For water need in mm, compute it in the app as ETc = Σ(Kc_stage × ET0 × days_stage), using FAO-56 Kc (Table B) and local ET0, for example from Open-Meteo `et0_fao_evapotranspiration`. That is more defensible than a fixed table.

### Gaps
- **Seasonal mm water requirements for cassava, rice, sugarcane, soybean, sorghum and mung bean were not verified in this session.** Commonly quoted FAO crop-info / FAO 1986 ranges are rice 450-700 mm (excluding land preparation and percolation), sugarcane 1500-2500 mm, soybean 450-700 mm, sorghum 450-650 mm, and cassava about 1000+ mm/yr. These come from training knowledge, are **unverified**, and need confirming on the [SSWM table](https://sswm.info/water-nutrient-cycle/water-sources/hardwares/conservation-soil-moisture/crop-selection) and the FAO crop-information pages (`fao.org/land-water/databases-and-software/crop-information/{crop}`). The English index URL returned 404 in this session.
- Mung bean and soybean per-hectare N fixation (kg N/ha) in Thailand: no figure was verified. Herridge et al. mung bean papers and Peoples et al. 2021 (Plant and Soil) are the places to look.
- **Typical Thai planting months: not verified from an official source.** Commonly cited practice, from training knowledge and **unverified**: main-season rice May-Aug (harvest Nov-Jan), second rice Jan-Mar (irrigated); maize rainy-season crop Apr-Jun (second crop Jul-Aug, or post-rice dry season Nov-Jan); cassava Oct-Dec or Apr-May (early rains); sugarcane Oct-Jan (irrigated or late-rainy) or Apr-May (rainfed); soybean / mung bean after rice Dec-Feb, or early rains Mar-May; sunn hemp and jack bean as green manure at the start of the rains (Apr-Jun), incorporated at flowering 45-60 days later. Southern Thailand (Songkhla) has a different rainfall regime, with its main rains Oct-Dec, so planting months there differ from the Central and Northeast regions. Confirm with DOA / OAE / Rice Department documents.
- No sunn hemp or jack bean entry in FAO-56. Use ECOCROP cycle days instead.

## 5. FAO resources: ECOCROP access and FAOSTAT API for Thailand yields

### Takeaway
ECOCROP was discontinued as a standalone FAO site around 2015 and now lives inside FAO GAEZ (search UI). A full CSV copy is freely downloadable from the OpenCLIM GitHub repo and was used for Table A. The FAOSTAT API is free with no key at `fenixservices.fao.org/faostat/api/v1/...`, but it returned **HTTP 521 (Cloudflare origin down)** in a live test on 2026-11-12. FAO launched a new API developer portal in April 2026. Use a cached snapshot (bulk CSV) instead of live calls.

### Cited Findings
- ECOCROP was discontinued around 2015 and moved to the GAEZ platform (gaez.fao.org/pages/ecocrop, /ecocrop-search). It covers minimum and maximum temperature, rainfall, soil pH, light, latitude, altitude and soil characteristics. — [FAO Land & Water: ECOCROP](https://www.fao.org/land-water/resources/tools/databases/ecocrop/en); [FAO Geospatial: ECOCROP](https://www.fao.org/geospatial/data-and-tools/data-portals/ecocrop/en)
- The full ECOCROP DB is available as `EcoCrop_DB.csv` (about 1.6 MB, columns including PHOPMN/PHOPMX, PHMIN/PHMAX, ROPMN/ROPMX, TEXT, DRA, GMIN/GMAX). It downloaded successfully on 2026-11-12. — [github.com/OpenCLIM/ecocrop](https://www.github.com/openclim/ecocrop)
- FAOSTAT API base `https://fenixservices.fao.org/faostat/api/v1`, no authentication. Example: `/en/data/QCL?area=216&element=5419&item=56&year=2023`. Thailand area code 216; elements 5419 yield, 5312 area harvested, 5510 production (inferred from DBnomics IDs, so verify). — [apis.io FAOSTAT Data API](https://apis.io/apis/unfao/unfao-data-api/); [DBnomics FAO/QCL](https://db.nomics.world/FAO/QCL?offset=20)
- Live test on 2026-11-12 of `fenixservices.fao.org/faostat/api/v1/en/data/QCL?...`: **HTTP 521** (Cloudflare, origin unreachable). — live call
- FAO announced a new FAOSTAT API developer portal on 13 April 2026, with JSON and CSV output and filters by area, item, element and year. — [FAO statistics highlight](https://www.fao.org/statistics/highlights-archive/highlights-detail/faostat-launches-a-new-api-developer-portal-to-make-data-access-easier/en)
- FAO's data catalog also lists "Crop production, yield, harvested area" as a dataset resource. — [data.fao.org catalog](https://data.fao.org/catalog/dataset/d24a448b-3b62-4c09-8c1d-4a39bb599876/resource/a394f40f-6e0b-44e1-844b-c36c4a4ca035)

### Inferences
- The 521 may mean the legacy fenixservices host is being retired in favour of the April 2026 portal. Do not hard-code it. Snapshot Thailand QCL yields (maize 56, cassava 125, rice 27, sugarcane 156, soybean 236, sorghum 83) into the static table. These item codes are standard FAOSTAT CPC-based item codes from training knowledge; verify them.
- For a rotation-ranking app, ECOCROP and FAO-56 should be embedded statically. They are reference tables, not live data.

### Gaps
- Did not determine the new FAOSTAT portal's base URL or whether it requires an API key.
- The licence of the OpenCLIM CSV copy and FAO's terms for ECOCROP reuse were not checked. FAO data is generally CC BY 4.0 / CC BY-NC-SA 3.0 IGO depending on the product; verify.
