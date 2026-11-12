# Free point-query weather & rainfall APIs (NASA POWER, GPM IMERG, Open-Meteo) for a lat/lng web app

Research date: 2026-11-12. Test point: Hat Yai, Thailand (lat 7.0086, lng 100.4747). Every "VERIFIED" item below comes from a live `curl` call made on 2026-11-12 with an `Origin: https://example.vercel.app` header to check CORS.

## 1. NASA POWER API: endpoint, parameters, latency, limits, key, CORS

### Takeaway
NASA POWER is the best NASA source for this app. It needs no API key, returns daily JSON per point, and sends `access-control-allow-origin: *` (VERIFIED), so the React app can call it straight from the browser. One AG request returns T2M/T2M_MAX/T2M_MIN, PRECTOTCORR (rain), RH2M, ALLSKY_SFC_SW_DWN (solar) and the soil wetness parameters GWETTOP/GWETROOT. Meteorology and soil wetness lag about 2-3 days and solar about 7-9 days, with missing days returned as `-999`.

### Cited Findings
- **Daily point endpoint (VERIFIED, HTTP 200, API v2.10.3):**
  `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN,GWETTOP,GWETROOT&community=AG&longitude=100.4747&latitude=7.0086&start=20261012&end=20261111&format=JSON`
  - Params: `parameters` (comma list), `community` (`AG` | `RE` | `SB`), `longitude`, `latitude`, `start`/`end` (YYYYMMDD), `format` (`JSON`, `CSV`, ...). No key or token was sent. — [POWER API docs](https://power.larc.nasa.gov/docs/services/api/), [Daily API docs](https://power.larc.nasa.gov/docs/services/api/temporal/daily/)
- **CORS (VERIFIED):** the response headers included `access-control-allow-origin: *` and `vary: Origin` when an Origin header was sent. The climatology endpoint also returned `access-control-allow-origin: *`. — live test, [POWER API](https://power.larc.nasa.gov/docs/services/api/)
- **Response shape (VERIFIED):** a GeoJSON Feature
  ```json
  {"type":"Feature","geometry":{"type":"Point","coordinates":[100.475,7.009,53.67]},
   "properties":{"parameter":{
      "T2M":{"20261012":27.58,"20261013":28.24, "...":0,"20261110":-999.0},
      "PRECTOTCORR":{"20261024":20.98,"20261025":57.69,"20261026":54.4, "...":0},
      "RH2M":{...},"ALLSKY_SFC_SW_DWN":{...},"GWETTOP":{"20261109":0.78},"GWETROOT":{"20261109":0.74}}},
   "header":{"title":"NASA/POWER Source Native Resolution Daily Data","api":{"version":"v2.10.3","name":"POWER Daily API"},
             "sources":["GEOSIT","FLASHFLUX","POWER"],"fill_value":-999.0,"time_standard":"LST","start":"20261012","end":"20261111"},
   "messages":[],
   "parameters":{"T2M":{"units":"C","longname":"Temperature at 2 Meters"},
                 "PRECTOTCORR":{"units":"mm/day","longname":"Precipitation Corrected"},
                 "RH2M":{"units":"%"},"ALLSKY_SFC_SW_DWN":{"units":"MJ/m^2/day","longname":"All Sky Surface Shortwave Downward Irradiance"},
                 "GWETTOP":{"units":"1","longname":"Surface Soil Wetness"},"GWETROOT":{"units":"1","longname":"Root Zone Soil Wetness"}},
   "times":{...}}
  ```
  Each date maps to a value (`parameter[CODE][YYYYMMDD]`). Missing data is `-999.0`, so filter it before charting. — live test
- **Sample values, Hat Yai, Oct 12 - Nov 9 2026 (VERIFIED):** T2M was 25.7-28.9 °C. PRECTOTCORR peaked at 57.69 mm/day (Oct 25) and 54.4 mm/day (Oct 26). RH2M was 75-92 %. GWETTOP was about 0.75-0.78 and GWETROOT about 0.74, on a 0-1 wetness fraction. — live test
- **Observed latency (VERIFIED on 2026-11-12):** the last valid day was 2026-11-09 for T2M, PRECTOTCORR, RH2M, GWETTOP and GWETROOT, a lag of about 3 days. The last valid day for ALLSKY_SFC_SW_DWN was 2026-11-03, a lag of about 9 days. Later days were `-999`. — live test
- **Official latency:** the POWER FAQ gives 2-3 days for meteorological parameters and 5-7 days for solar parameters. POWER's llms.txt says "2 to 7 days depending on source provider (updated multiple times daily)." — [POWER FAQ](https://power.larc.nasa.gov/docs/faqs/data/), [power llms.txt](https://power.larc.nasa.gov/llms.txt)
- **Data sources:** the response header lists `GEOSIT` (GEOS-IT meteorology, near real time), `FLASHFLUX` (solar) and `POWER`. The `x-data-sources: geosit,flashflux,power` response header says the same. — live test; [POWER data sources](https://power.larc.nasa.gov/docs/methodology/data/sources/)
- **Rate limits:** POWER does not publish a fixed number. A 2021 forum reply from the POWER team mentioned 30 requests/min on climatology. A later reply said there is no set limit but that usage is monitored and throttled for equitable access. The API returns HTTP 429 "Too Many Requests" when throttling. — [Earthdata forum: POWER rate limit](https://forum.earthdata.nasa.gov/viewtopic.php?p=15146), [POWER API docs](https://power.larc.nasa.gov/docs/services/api/)
- **API key:** POWER needs none. It is separate from api.nasa.gov, whose limits are key-based (default 1,000 requests/hour), so those limits do not apply. — [api.nasa.gov auth](https://api.nasa.gov/assets/html/authentication.html); live test needed no key
- **Climatology endpoint for long-term monthly normals (VERIFIED):**
  `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN&community=AG&longitude=100.4747&latitude=7.0086&format=JSON`
  - Shape: `properties.parameter.PRECTOTCORR = {"JAN":3.48,"FEB":1.13,...,"OCT":8.41,"NOV":11.55,"DEC":8.92,"ANN":5.53}` (mm/day)
  - Header range: "25-year Meteorological and Solar Monthly & Annual Climatologies (January 2001 - December 2025)". Sources: SYN1DEG, MERRA2, POWER. API v2.10.1.
  - Hat Yai normals: T2M ANN 26.77 °C, RH2M ANN 84.69 %, ALLSKY ANN 18.04 MJ/m²/day. November is the wettest month at 11.55 mm/day, which fits the southern Thailand NE-monsoon season. — live test
- **Other endpoints:** POWER also has `/api/temporal/hourly/point`, `/api/temporal/monthly/point` (start/end as YYYY) and `/api/temporal/daily/regional`. — [POWER API docs](https://power.larc.nasa.gov/docs/services/api/)

### Inferences
- The browser can call POWER directly. A Vercel proxy is optional and would only add caching, for example `Cache-Control: s-maxage=21600`, which also helps avoid the monitored throttling.
- The "rain deficit vs normal" feature should compare the last 30 days of PRECTOTCORR with the climatology month value × days.
- GWETTOP and GWETROOT are model-derived soil wetness fractions (0 = dry, 1 = saturated) from the GEOS/MERRA-2 land model. They work as a "soil moisture" indicator without SMAP/Earthdata, but they are not field-measured volumetric water content.
- Code should request `end = today`, then trim trailing `-999` days and show "data up to <last valid date>".

### Gaps
- POWER's own docs did not confirm whether PRECTOTCORR is IMERG-derived. The response lists GEOS-IT as the NRT source, which suggests the near-real-time precipitation is model/assimilation-based (GEOS-IT, bias-corrected) rather than IMERG satellite precipitation. I could not get the parameter-dictionary page to confirm this.
- I found no current published numeric rate limit.

## 2. NASA GPM IMERG per-point access without Earthdata Login

### Takeaway
Raw IMERG data needs a free Earthdata Login (EDL) account plus a bearer token or cookie (VERIFIED: file download redirects to urs.earthdata.nasa.gov). The keyless GES DISC Hydrology "Data Rods" point time-series service has been retired (VERIFIED: the old URL now redirects to a discontinuation alert). For a hackathon, calling IMERG from the browser is not realistic. Either use POWER/Open-Meteo for rain, or add a Vercel function that holds an EDL token and subsets IMERG through OPeNDAP.

### Cited Findings
- **Data Rods retired (VERIFIED):** a request to `https://hydro1.gesdisc.eosdis.nasa.gov/daac-bin/access/timeseries.cgi?variable=GPM:GPM_3IMERGDL.07:precipitation&location=GEOM:POINT(100.4747, 7.0086)&...&type=asc2` returned `301` to `https://disc.gsfc.nasa.gov/information/alerts?title=The Hydrology Data Rods service will be discontinued no earlier than October 31, 2025 and transitioned to a new data access method`. — live test. Earlier Earthdata articles still describe Data Rods as active, so they are outdated. — [Earthdata: data rods for hydrology](https://www.earthdata.nasa.gov/learn/articles/data-rods-for-hydrology)
- **IMERG file access needs EDL (VERIFIED):** a GET of `https://gpm1.gesdisc.eosdis.nasa.gov/data/GPM_L3/GPM_3IMERGDL.07/2026/10/3B-DAY-L.MS.MRG.3IMERG.20261001-S000000-E235959.V07B.nc4` returned `302` to `https://urs.earthdata.nasa.gov/oauth/authorize/...`. The directory listing and the OPeNDAP `contents.html` page are public (HTTP 200), but the data itself needs login. — live test
- **Token method:** GES DISC user services advise generating a token at https://urs.earthdata.nasa.gov/ and sending it as an `Authorization: Bearer <token>` header. Users must also approve the GES DISC application in their EDL profile before first use. — [Earthdata forum: IMERG download](https://forum.earthdata.nasa.gov/viewtopic.php?p=25221), [EDL DAP services doc](https://sit.urs.earthdata.nasa.gov/documentation/for_users/data_access/dap_services), [EDL API](https://www.earthdata.nasa.gov/engage/open-data-services-and-software/api/earthdata-login-api)
- **IMERG product facts:** 0.1° × 0.1° grid (~10 km), 30-minute base resolution, record from June 2000 to present (includes the TRMM era). TMPA ended 2019-12-31. The daily Early-run collection is `GPM_3IMERGDL.07`. — [GPM FAQ](https://gpm.nasa.gov/resources/faq), [IMERG V07 release notes](https://gpm.nasa.gov/sites/default/files/2024-02/IMERG_V07_ReleaseNotes_240221.pdf)
- **Other NASA point-extraction options:** GES DISC subsetting, Giovanni and STORM are listed. All of them sit behind EDL. — [AMS2023 HDISC poster](https://ntrs.nasa.gov/api/citations/20230000065/downloads/AMS2023_HDISC_final.pdf)

### Inferences
- **Realistic hackathon path:** (a) use POWER PRECTOTCORR plus Open-Meteo for rain, and label IMERG as "future work". Or (b) add a Vercel serverless function `/api/imerg?lat&lng&date` that stores an EDL token in an env var (`EARTHDATA_TOKEN`). It would request OPeNDAP ASCII for a single grid cell, e.g. `.../opendap/GPM_L3/GPM_3IMERGDL.07/YYYY/MM/3B-DAY-L.MS.MRG.3IMERG.YYYYMMDD-S000000-E235959.V07B.nc4.ascii?precipitation[0:0][lonIdx][latIdx]`, with index = floor((coord + 180 or 90) / 0.1). The IMERG array order is time, lon, lat. Option (b) is one request per day, so it is slow for 30-day series.
- **Never put an EDL token in browser code.** Any IMERG access must go through a proxy.

### Gaps
- The text of the GES DISC alert naming the Data Rods replacement did not render (JS page), so the replacement service's endpoint is unknown.
- The OPeNDAP ASCII request timed out without auth in my test, so the exact index URL above is untested. Browser CORS behaviour for EDL-protected OPeNDAP is also unverified.

## 3. 5-7 day rain/temperature forecast: free no-key alternatives (Open-Meteo)

### Takeaway
NASA has no simple forecast API. Open-Meteo is free, needs no key and sends full CORS headers (VERIFIED). It returns a 7-day daily forecast with rain, rain probability, temperature, ET0, solar radiation and humidity, plus hourly soil moisture and soil temperature forecasts. A matching ERA5-based archive API covers recent history up to yesterday. The catch is that the free tier is non-commercial only, and limits apply per IP, so Vercel proxies share a quota.

### Cited Findings
- **Forecast endpoint (VERIFIED, HTTP 200, no key):**
  `https://api.open-meteo.com/v1/forecast?latitude=7.0086&longitude=100.4747&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,rain_sum,et0_fao_evapotranspiration,shortwave_radiation_sum,relative_humidity_2m_mean&hourly=soil_moisture_0_to_1cm,soil_moisture_3_to_9cm,soil_temperature_6cm&timezone=Asia%2FBangkok&forecast_days=7`
  - `forecast_days` accepts up to 16. The VERIFIED response shape is columnar arrays:
  ```json
  {"latitude":6.9947276,"longitude":100.48101,"timezone":"Asia/Bangkok","elevation":12.0,
   "daily_units":{"temperature_2m_max":"°C","precipitation_sum":"mm","precipitation_probability_max":"%","et0_fao_evapotranspiration":"mm","shortwave_radiation_sum":"MJ/m²","relative_humidity_2m_mean":"%"},
   "daily":{"time":["2026-11-12",...,"2026-11-18"],
            "temperature_2m_max":[30.3,29.7,30.1,29.0,29.2,30.4,30.2],
            "temperature_2m_min":[23.5,23.3,23.2,23.6,23.4,23.6,23.9],
            "precipitation_sum":[25.4,14.7,17.8,6.5,3.6,4.7,4.6],
            "precipitation_probability_max":[99,93,96,100,94,80,93],
            "rain_sum":[7.9,5.7,2.6,2.0,1.2,1.1,1.9],
            "et0_fao_evapotranspiration":[3.29,3.27,2.97,3.07,3.02,3.62,3.97],
            "shortwave_radiation_sum":[16.71,...],"relative_humidity_2m_mean":[93,...]},
   "hourly_units":{"soil_moisture_0_to_1cm":"m³/m³","soil_temperature_6cm":"°C"},"hourly":{"time":[...],...}}
  ```
  — live test
- **CORS (VERIFIED):** responses include `access-control-allow-origin: *`, allowed methods `GET, POST, OPTIONS`, and exposed headers `x-ratelimit-limit, x-ratelimit-remaining, x-ratelimit-reset, retry-after`. — live test
- **Historical/archive endpoint, ERA5-based (VERIFIED):**
  `https://archive-api.open-meteo.com/v1/archive?latitude=7.0086&longitude=100.4747&start_date=2026-10-12&end_date=2026-11-11&daily=temperature_2m_max,precipitation_sum,shortwave_radiation_sum&timezone=Asia%2FBangkok`
  - It returned data through 2026-11-11 (yesterday), e.g. Nov 10 precipitation_sum 40.8 mm and Nov 11 15.2 mm. That makes it fresher than POWER for the most recent days. — live test
- **Terms:** the free API is for non-commercial use only; sites or apps with subscriptions or ads do not qualify. Limits are under 10,000 calls/day, 5,000/hour and 600/minute (300,000/month), with data under CC-BY 4.0, so attribution to Open-Meteo is required. Commercial use needs a paid plan. — [Open-Meteo terms](https://open-meteo.com/en/terms)
- **Shared-IP warning:** limits apply per IP. Users on Vercel or Netlify may hit them sooner, and Open-Meteo suggests Cloudflare Workers. Misusing apps or IPs may be blocked without notice. — [Open-Meteo terms](https://open-meteo.com/en/terms)

### Inferences
- **Recommended architecture:** call Open-Meteo directly from the browser, which spreads the per-IP limits across end users, and skip the Vercel proxy for it. Call POWER from the browser too, or through a cached Vercel function for "NASA" branding and climatology. Show "Weather data by Open-Meteo.com (CC BY 4.0)" and "NASA POWER" attribution.
- **Good farm signals from the Nov 12-18 Hat Yai forecast:** `precipitation_probability_max` of 93-100 % and 25 mm today give a "heavy rain / don't spray or fertilize" alert. `et0_fao_evapotranspiration` minus precipitation gives an irrigation-need estimate.
- **Note:** precipitation_sum and rain_sum differ a lot (25.4 vs 7.9 mm). precipitation_sum includes showers, so the app should use `precipitation_sum` for total rain.
- **Data mismatch:** POWER and Open-Meteo disagree on single days (e.g. Nov 9: POWER 9.63 mm, Open-Meteo archive 28.6 mm). The app should name one source per chart and not mix them.

### Gaps
- I did not check whether a hackathon or school demo counts as "non-commercial". It likely does, but this is unconfirmed.
- I did not test other no-key forecast options such as MET Norway (needs a User-Agent and has its own CORS behaviour) or the Thai Meteorological Department (TMD) API (needs a key).
