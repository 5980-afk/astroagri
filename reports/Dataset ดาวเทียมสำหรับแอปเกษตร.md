# ห้า API ฟรีใช้ข้อมูลจริงกับ AstroAgri ได้ทันที

AstroAgri ใช้ข้อมูลจริงได้ทันทีโดยไม่ต้องมี API key และไม่ต้องสร้างบัญชี มีห้าแหล่งที่ทดสอบจริงแล้ว (ด้วย `curl` เมื่อ 2026-11-12 ที่จุดหาดใหญ่ lat 7.0086, lng 100.4747 พร้อมส่ง header `Origin` เพื่อเช็ค CORS) ว่าเรียกจาก browser ได้ตรงๆ ได้แก่ **NASA POWER** (อากาศ ฝน รังสี และ soil wetness), **Open-Meteo** (พยากรณ์ 7–16 วัน ข้อมูลย้อนหลัง ET0 และความชื้นดินหน่วย m³/m³), **ORNL DAAC MODIS Subsets** (NDVI/EVI 250 ม. และ LST 1 กม.), **Microsoft Planetary Computer** (ค่าพิกเซล Sentinel-2 ความละเอียด 10 ม.) และ **ISRIC SoilGrids** (pH, SOC, N, CEC และ texture) ส่วน "ของแท้" อย่าง **SMAP** และ **GPM IMERG** ต้องใช้ Earthdata Login (EDL) และต้องผ่าน Vercel serverless proxy เท่านั้น เพราะ AppEEARS ไม่ส่ง CORS header และ token ของ EDL ห้ามอยู่ในโค้ดฝั่ง browser ข้อมูลพืช (FAO ECOCROP, FAO-56 Kc, ปฏิทินเพาะปลูกไทย) ไม่มี API ที่ใช้งานได้จริง จึงควรฝังเป็นตาราง static ใน Supabase ข้อจำกัดหลักที่ต้องออกแบบรองรับมีห้าข้อ คือ SoilGrids จำกัด 5 calls/นาที และคืน `null` ในเขตเมือง ORNL MODIS ดึงได้สูงสุด 10 วันที่ต่อ request และช้า 5–20 วินาที เมฆฤดูมรสุมทำให้ NDVI/LST ภาคใต้หายเกือบทั้งฤดู Terra/Aqua MODIS จะเริ่มปิดตัวช่วงปลายปี 2026 ถึงต้นปี 2027 และ Open-Meteo ฟรีเฉพาะการใช้งานที่ไม่ใช่เชิงพาณิชย์ สถาปัตยกรรมที่แนะนำจึงเป็นแบบสองชั้น ชั้นแรก (Tier 0) ให้ browser เรียกแหล่งที่ keyless และมี CORS โดยตรง แล้ว cache ผลที่ช้าหรือมี quota ไว้ใน Supabase ชั้นที่สอง (Tier 1) ค่อยเพิ่ม SMAP, IMERG และ Copernicus ผ่าน `/api/*` บน Vercel เมื่อทีมมีบัญชีแล้ว

## แหล่งข้อมูลห้าแหล่งเรียกจาก browser ได้เลย ส่วนอีกสามแหล่งต้องมี proxy

ตารางด้านล่างสรุปผลทดสอบจริง และตอบคำถามหลักว่าแต่ละ dataset ฟรีหรือไม่ ต้องมี key หรือไม่ มี CORS หรือไม่ และควรเรียกจากไหน

| Dataset / บริการ | ใช้ทำอะไรในแอป | ฟรี / key | CORS (ทดสอบจริง) | เรียกจาก | Latency ของข้อมูล |
|---|---|---|---|---|---|
| NASA POWER daily/climatology | อุณหภูมิ ฝน RH รังสี GWETTOP/GWETROOT ค่าปกติรายเดือน | ฟรี ไม่มี key | `*` | Browser (proxy เป็นทางเลือก ใช้เพื่อ cache) | อุตุฯ ~2–3 วัน, solar ~7–9 วัน |
| Open-Meteo forecast/archive | พยากรณ์ 7–16 วัน ET0 ความชื้นดิน m³/m³ ย้อนหลังถึงเมื่อวาน | ฟรีเฉพาะ non-commercial ไม่มี key | `*` | Browser (ไม่ควรผ่าน Vercel เพราะ quota นับต่อ IP) | พยากรณ์ real-time, ERA5-Land ~5 วัน |
| ORNL DAAC MODIS Subsets | NDVI/EVI (MOD13Q1), LST (MOD11A2/MYD11A2), phenology (MCD12Q2) | ฟรี ไม่มี key | echo Origin (ห้ามใช้ custom header) | Browser หรือ cron แล้ว cache | ~3–4 สัปดาห์ |
| Planetary Computer (Sentinel-2 L2A) | NDVI 10 ม. ระดับแปลง | ฟรี ไม่มี key | `*` | Browser หรือ Vercel | ~ไม่กี่วัน (รอบโคจร 5 วัน) |
| ISRIC SoilGrids v2.0 | pH, SOC, N, CEC, texture, กลุ่มดิน WRB | ฟรี ไม่มี key (beta) | `*` | Vercel + cache (เพราะ 5 calls/นาที) | static |
| SMAP (AppEEARS) | ความชื้นดินจากดาวเทียมจริง | ฟรี แต่ต้องมี EDL | ไม่มี CORS (OPTIONS ได้ 403) | Vercel เท่านั้น ทำงานแบบ async | ~1–4 วัน |
| GPM IMERG (GES DISC) | ฝนจากดาวเทียม 0.1° | ฟรี แต่ต้องมี EDL | ไม่ได้ทดสอบ | Vercel เท่านั้น | — |
| Copernicus Data Space Statistical API | NDVI เฉลี่ยทั้ง polygon คุณภาพสูง | ฟรี 10,000 PU/เดือน ต้องมี OAuth secret | มี แต่ห้ามเปิดเผย secret | Vercel เท่านั้น | ~ไม่กี่วัน |
| FAO ECOCROP / FAO-56 / FAOSTAT | ตารางพารามิเตอร์พืช ผลผลิตไทย | ฟรี | — | ฝังเป็น static ใน Supabase | static |

แหล่งที่มา: [POWER API docs](https://power.larc.nasa.gov/docs/services/api/), [Open-Meteo terms](https://open-meteo.com/en/terms), [ORNL DAAC web service](https://modis.ornl.gov/data/modis_webservice.html), [PC reading STAC](https://planetarycomputer.microsoft.com/docs/quickstarts/reading-stac), [rest.isric.org](https://rest.isric.org/), [AppEEARS API](https://appeears.earthdatacloud.nasa.gov/api/), [CDSE Quotas](https://documentation.dataspace.copernicus.eu/Quotas.html)

ข้อสังเกตเชิงสถาปัตยกรรมคือ **Open-Meteo ควรเรียกจาก browser ของผู้ใช้โดยตรง** เพราะ rate limit (ต่ำกว่า 10,000 calls/วัน, 5,000/ชั่วโมง, 600/นาที) นับต่อ IP และ Open-Meteo เตือนไว้ว่าผู้ใช้บน Vercel/Netlify จะใช้ quota ร่วมกันจนชนเพดานเร็วกว่า ([Open-Meteo terms](https://open-meteo.com/en/terms)) ส่วน **SoilGrids ควรผ่าน serverless และ cache** ด้วยเหตุผลกลับกัน เพราะเพดาน 5 calls/นาทีต่ำมาก ([rest.isric.org](https://rest.isric.org/)) ถ้าให้ทุก client เรียกเองจะชนเพดานทันที

## สภาพอากาศและฝน: NASA POWER สำหรับประวัติ, Open-Meteo สำหรับพยากรณ์

NASA POWER เป็นแหล่ง NASA ที่เหมาะกับแอปนี้ที่สุด **request เดียวใน community `AG` ได้ T2M, T2M_MAX, T2M_MIN, PRECTOTCORR (ฝน mm/day), RH2M, ALLSKY_SFC_SW_DWN (MJ/m²/day), GWETTOP และ GWETROOT ครบ** ไม่ต้องใช้ key และ response มี `access-control-allow-origin: *` ([POWER Daily API](https://power.larc.nasa.gov/docs/services/api/temporal/daily/))

```
GET https://power.larc.nasa.gov/api/temporal/daily/point
    ?parameters=T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN,GWETTOP,GWETROOT
    &community=AG&latitude={lat}&longitude={lng}
    &start=YYYYMMDD&end=YYYYMMDD&format=JSON
```

Response เป็น GeoJSON Feature ค่าอยู่ที่ `properties.parameter[CODE][YYYYMMDD]` และวันที่ไม่มีข้อมูลเป็น `-999.0` (`header.fill_value`) ผลทดสอบวันที่ 12 พ.ย. 2026 พบว่าวันล่าสุดที่มีค่าจริงของอุตุฯ คือ 9 พ.ย. (ช้า ~3 วัน) และของ solar คือ 3 พ.ย. (ช้า ~9 วัน) ตรงกับ FAQ ที่ระบุ 2–3 วันและ 5–7 วันตามลำดับ ([POWER FAQ](https://power.larc.nasa.gov/docs/faqs/data/)) โค้ดจึงควรส่ง `end = วันนี้` แล้วตัด `-999` ท้ายชุดออก และแสดงข้อความ "ข้อมูลถึงวันที่ ..." สำหรับฟีเจอร์ "ฝนขาด/เกินเทียบค่าปกติ" ให้ใช้ endpoint climatology ซึ่งคืนค่าเฉลี่ย 25 ปี (2001–2025) แยกตามเดือน เช่น หาดใหญ่ PRECTOTCORR เดือน NOV = **11.55 mm/day** ซึ่งเป็นเดือนที่ฝนตกมากที่สุด สอดคล้องกับมรสุมตะวันออกเฉียงเหนือของภาคใต้ ([POWER API docs](https://power.larc.nasa.gov/docs/services/api/))

```
GET https://power.larc.nasa.gov/api/temporal/climatology/point
    ?parameters=T2M,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN&community=AG
    &latitude={lat}&longitude={lng}&format=JSON
```

POWER ไม่ได้ประกาศ rate limit เป็นตัวเลข ทีมงานตอบใน forum ว่าไม่มีเพดานตายตัว แต่มีการเฝ้าดูและ throttle แล้วคืน HTTP 429 ([Earthdata forum](https://forum.earthdata.nasa.gov/viewtopic.php?p=15146)) จึงควรครอบด้วย Vercel function ที่ตั้ง `Cache-Control: s-maxage=21600` เพื่อลดจำนวน request ซ้ำ

POWER ไม่มีพยากรณ์ จึงต้องใช้ **Open-Meteo** ซึ่งคืนค่ารายวันแบบ columnar arrays (`daily.time[]`, `daily.precipitation_sum[]` ...) ทั้ง `precipitation_probability_max`, `et0_fao_evapotranspiration` และความชื้นดินรายชั่วโมง โดย `forecast_days` ตั้งได้สูงสุด 16 ([Open-Meteo docs](https://open-meteo.com/en/docs))

```
GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lng}
    &daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,
           et0_fao_evapotranspiration,shortwave_radiation_sum,relative_humidity_2m_mean
    &hourly=soil_moisture_0_to_1cm,soil_moisture_3_to_9cm,soil_temperature_6cm
    &timezone=Asia%2FBangkok&forecast_days=7

GET https://archive-api.open-meteo.com/v1/archive?latitude={lat}&longitude={lng}
    &start_date=YYYY-MM-DD&end_date=YYYY-MM-DD
    &daily=temperature_2m_max,precipitation_sum,shortwave_radiation_sum&timezone=Asia%2FBangkok
```

ในการทดสอบ archive API มีข้อมูลถึง "เมื่อวาน" (11 พ.ย.) จึงสดกว่า POWER ([Open-Meteo Historical API](https://open-meteo.com/en/docs/historical-weather-api)) สำหรับฝนรวมให้ใช้ `precipitation_sum` ไม่ใช่ `rain_sum` เพราะสองค่านี้ต่างกันมาก (25.4 กับ 7.9 mm ในวันเดียวกัน) และ **ห้ามผสมสองแหล่งในกราฟเดียว** เพราะค่ารายวันขัดกัน เช่น 9 พ.ย. POWER ได้ 9.63 mm แต่ Open-Meteo ได้ 28.6 mm ข้อมูลอยู่ภายใต้ CC BY 4.0 จึงต้องแสดง attribution "Weather data by Open-Meteo.com" ส่วนการใช้งานเชิงพาณิชย์ (มีค่าสมาชิกหรือโฆษณา) ต้องซื้อแผน ([Open-Meteo terms](https://open-meteo.com/en/terms)) การใช้ในงาน hackathon หรือโรงเรียนน่าจะนับเป็น non-commercial แต่ยังไม่ได้ยืนยัน

**GPM IMERG ไม่เหมาะกับ Tier 0** เพราะบริการ point time series แบบไม่ต้อง login ของ GES DISC ("Hydrology Data Rods") ถูกยกเลิกไปแล้ว URL เดิมถูก redirect ไปหน้าประกาศยุติบริการ ([Earthdata: data rods](https://www.earthdata.nasa.gov/learn/articles/data-rods-for-hydrology) เป็นบทความที่ล้าสมัย) และไฟล์ `GPM_3IMERGDL.07` redirect ไปที่ `urs.earthdata.nasa.gov/oauth/authorize` ([Earthdata forum: IMERG](https://forum.earthdata.nasa.gov/viewtopic.php?p=25221)) ถ้าต้องการจริงให้ทำ `/api/imerg` ที่ถือ `EARTHDATA_TOKEN` ไว้ใน env แล้ว subset ผ่าน OPeNDAP ทีละวัน (grid 0.1°, ลำดับ array เป็น time, lon, lat) แต่ URL รูปแบบนี้ยังไม่ได้ทดสอบ และช้ามากสำหรับชุด 30 วัน นอกจากนี้เอกสาร POWER ยังไม่ยืนยันว่า PRECTOTCORR มาจาก IMERG (header ระบุ source เป็น GEOS-IT) จึงไม่ควรติดป้ายฝนจาก POWER ว่าเป็น "ฝนจากดาวเทียม GPM"

## ความชื้นดิน: GWET ของ POWER ใช้ได้ทันที ส่วน SMAP ต้องรอทำผ่าน AppEEARS

ทางที่ใช้ได้ทันทีมีสองเส้น เส้นแรกคือ **Open-Meteo** ซึ่งให้ค่าเป็น m³/m³ โดยตรง เรียก forecast พร้อม `past_days=30` (รองรับถึง 92) ครั้งเดียวก็ได้กราฟ "30 วันที่ผ่านมาจนถึงวันนี้" ([Open-Meteo Forecast API](https://open-meteo.com/en/docs))

```
GET https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lng}
    &hourly=soil_moisture_0_to_1cm,soil_moisture_1_to_3cm,soil_moisture_3_to_9cm,soil_moisture_9_to_27cm
    &past_days=30&forecast_days=1&timezone=Asia/Bangkok
```

ชื่อชั้นดินของ forecast (0-1/1-3/3-9/9-27/27-81 cm) ไม่ตรงกับของ archive ซึ่งเป็นชั้นแบบ ERA5 (`soil_moisture_0_to_7cm_mean`, `soil_moisture_7_to_28cm_mean` รายวัน และ 28-100, 100-255 รายชั่วโมง) frontend จึงต้องรองรับทั้งสองแบบ ([Open-Meteo Historical API](https://open-meteo.com/en/docs/historical-weather-api)) อีกข้อที่ควรรู้คือ `models=gfs_seamless` คืน `null` ทุกชั้นที่จุดทดสอบ ให้ใช้ค่า default หรือ `ecmwf_ifs025` แทน

เส้นที่สองคือ **NASA POWER `GWETTOP` (0–5 ซม.), `GWETROOT` (~1 ม.) และ `GWETPROF`** ซึ่งมีป้าย NASA และตอบกลับเร็ว แต่**หน่วยเป็น wetness 0–1 (ระดับความอิ่มตัว) ไม่ใช่ปริมาณน้ำเชิงปริมาตร** ([POWER parameter manager](https://power.larc.nasa.gov/api/system/manager/parameters?community=AG&temporal=daily)) ที่จุดทดสอบวันที่ 9 พ.ย. ได้ GWETTOP 0.78 ถ้าแปลงโดยคูณ porosity ~0.45 จะได้ ≈0.35 m³/m³ ซึ่งอยู่ในระดับเดียวกับ Open-Meteo (0.42) แต่ UI ควรแสดงเป็น "% ความอิ่มตัว (78%)" ซึ่งซื่อตรงกว่าการแปลงเอง ส่วนพารามิเตอร์ SMAP ใน POWER (`SFMC`, `RZMC`, `PRMC`) **คืนแต่ `-999` ทุกวันที่และทุกพื้นที่ที่ทดสอบ** และ `SFMC_PRCNTL` ได้ HTTP 422 ([POWER Hydrology sources](https://power.larc.nasa.gov/docs/methodology/data/sources_hydrology/)) จึงยังใช้ไม่ได้

SMAP จริงทำได้ผ่าน **AppEEARS point task** ซึ่งรองรับ `SPL4SMGP.008` (layer `Geophysical_Data_sm_surface` และ `Geophysical_Data_sm_rootzone`, 9 กม., ทุก 3 ชั่วโมง, ไม่มีช่องว่างเพราะเป็น model assimilation) และ `SPL3SMP_E.006` (layer `Soil_Moisture_Retrieval_Data_AM_soil_moisture` ซึ่งมีช่องว่างตามแนวโคจร) ([AppEEARS SPL4SMGP.008](https://appeears.earthdatacloud.nasa.gov/api/product/SPL4SMGP.008)) ขั้นตอนเริ่มจาก `POST /api/login` ด้วย Basic auth (EDL) เพื่อรับ Bearer token อายุ ~48 ชม. จากนั้น `POST /api/task` ด้วย body `{"task_type":"point","params":{"dates":[{"startDate":"MM-DD-YYYY","endDate":"MM-DD-YYYY"}],"layers":[{"product":"SPL4SMGP.008","layer":"Geophysical_Data_sm_surface"}],"coordinates":[{"latitude":..,"longitude":..}]}}` ซึ่งได้ 202 พร้อม `task_id` แล้ว poll ที่ `GET /status/{task_id}` จนเสร็จ จึง `GET /bundle/{task_id}` เพื่อดาวน์โหลด CSV ([AppEEARS API docs](https://appeears.earthdatacloud.nasa.gov/api/)) ทั้งหมดนี้ต้องทำใน Vercel เพราะ **AppEEARS ไม่ส่ง CORS header** และต้องแยกเป็นงาน async (ส่ง task, เก็บ `task_id` ใน Supabase, ให้ Vercel Cron มา poll) ห้ามวน poll ภายใน request เดียวเพราะจะชน timeout ของ function ข้อมูลที่ได้สดพอใช้ (SPL3SMP_E ช้า ~1–2 วัน, SPL4SMGP ~2–4 วัน ตาม [CMR](https://cmr.earthdata.nasa.gov/search/granules.json?short_name=SPL4SMGP&sort_key=-start_date&page_size=1)) แต่ AppEEARS ไม่ได้บอกเวลาประมวลผลหรือ rate limit ไว้ ชื่อ "NASA SMAP satellite" ควรสงวนไว้สำหรับข้อมูลชุดนี้เท่านั้น

## NDVI และ LST: MODIS ให้ประวัติ 26 ปี, Sentinel-2 ให้ภาพปัจจุบันระดับแปลง

**ORNL DAAC MODIS/VIIRS Subsets** (`https://modis.ornl.gov/rst/api/v1/`) ไม่ต้องใช้ key และ echo `Origin` กลับใน `access-control-allow-origin` แต่ preflight `OPTIONS` ได้ 405 ดังนั้น fetch จาก browser ต้องเป็น "simple request" ใส่ได้แค่ `Accept: application/json` ห้ามเพิ่ม header อื่น ([ORNL DAAC web service](https://modis.ornl.gov/data/modis_webservice.html))

```
GET https://modis.ornl.gov/rst/api/v1/MOD13Q1/dates?latitude={lat}&longitude={lng}
GET https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset?latitude={lat}&longitude={lng}
    &band=250m_16_days_NDVI&startDate=A2026145&endDate=A2026289&kmAboveBelow=0&kmLeftRight=0
GET .../MOD11A2/subset?...&band=LST_Day_1km&...   (และ MYD11A2 สำหรับ Aqua)
```

ข้อจำกัดสำคัญคือ **ดึงได้สูงสุด 10 วันที่ต่อ `/subset`** ถ้าเกินจะได้ HTTP 400 "exceeds maximum subset tiles support of 10" ดังนั้นข้อมูล NDVI 1 ปี (23 composites) ต้องใช้ 3 call และ LST 1 ปีต้องใช้ 5 call โดยแต่ละ call ใช้เวลา 5–20 วินาที ข้อมูลล่าสุดในวันทดสอบคือ 2026-10-16 สำหรับ NDVI และ 2026-10-24 สำหรับ LST ([ORNL DAAC](https://modis.ornl.gov/rst/api/v1/)) การถอดค่ามีสามกฎ NDVI ถ้าค่าดิบเท่ากับ `-3000` ให้ถือเป็น `null` ไม่เช่นนั้นคูณ `0.0001` LST ถ้าค่าดิบเท่ากับ `0` ให้ถือเป็น `null` ไม่เช่นนั้นคูณ `0.02` แล้วลบ 273.15 และให้ join กับ band `250m_16_days_pixel_reliability` โดยเก็บเฉพาะค่า 0–1 ([MOD13Q1 bands](https://modis.ornl.gov/rst/api/v1/MOD13Q1/bands), [MOD11A2 bands](https://modis.ornl.gov/rst/api/v1/MOD11A2/bands)) ผลทดสอบชี้ปัญหาเฉพาะของภาคใต้ชัดเจน คือ **9 ใน 10 composite ช่วงมรสุมพฤษภาคมถึงตุลาคมถูก flag reliability 3 (เมฆ) และ LST กลางวันของ Terra 8 ใน 9 ค่าเป็น fill** แอปจึงต้องทน gap ได้ ใช้ upper-envelope หรือ smoothing กับ NDVI และใช้ LST ของ Terra/Aqua ค่าล่าสุดที่มี พร้อมแสดงวันที่ของค่านั้น

ปัญหาเชิงกลยุทธ์คือ NASA ประกาศว่า Terra/Aqua "จะเริ่มปิดการทำงานช่วงปลายปี 2026/ต้นปี 2027" ([NASA Earthdata alert](https://www.earthdata.nasa.gov/data/alerts-outages/transition-from-modis-viirs)) โดยแต่ละแหล่งระบุวันที่ไม่ตรงกัน ([CAMS](https://atmosphere.copernicus.eu/drifting-away-modis-cams-global-fire-assimilation-system)) ส่วนผลิตภัณฑ์ Suomi-NPP VIIRS ยุติไปตั้งแต่ 1 พ.ย. 2026 ([Earthdata forum](https://forum.earthdata.nasa.gov/viewtopic.php?p=26446)) และ VNP21A2 บน ORNL ก็มีข้อมูลถึงแค่เมษายน 2024 ดังนั้น MODIS ผ่าน ORNL เหมาะกับ "ประวัติ 2000–2026 และ demo" แต่ไม่ควรเป็นแหล่ง NDVI หลักระยะยาว นอกจากนี้พิกเซล MODIS 250 ม. มีพื้นที่ 6.25 ha ซึ่งใหญ่กว่าแปลงเกษตรรายย่อย ค่าที่ได้จึงเป็นค่าระดับ "ละแวก" ไม่ใช่ค่าของแปลง

ทางแก้ที่ไม่ต้องใช้ key คือ **Microsoft Planetary Computer** ซึ่งทดสอบแล้วว่า STAC search และ point query คืน `access-control-allow-origin: *` และตอบภายในไม่ถึง 1 วินาที ([PC SAS docs](https://planetarycomputer.microsoft.com/docs/concepts/sas), [TiTiler STAC endpoints](https://developmentseed.org/titiler/endpoints/stac))

```
POST https://planetarycomputer.microsoft.com/api/stac/v1/search
  {"collections":["sentinel-2-l2a"],"intersects":{"type":"Point","coordinates":[{lng},{lat}]},
   "datetime":"2026-09-01/2026-11-12","query":{"eo:cloud_cover":{"lt":60}}}

GET https://planetarycomputer.microsoft.com/api/data/v1/item/point/{lng},{lat}
    ?collection=sentinel-2-l2a&item={item_id}&assets=B04&assets=B08&assets=SCL
  → {"values":[2108.0,2243.0,10.0],"band_names":["B04_b1","B08_b1","SCL_b1"]}
```

ให้คำนวณ NDVI = (B08 − B04)/(B08 + B04) ฝั่ง client เพราะพารามิเตอร์ `expression=` ได้ 400 ในการทดสอบ และให้ตัดพิกเซลที่ SCL เป็นเมฆหรือเงา (3, 8, 9, 10) ทิ้ง ข้อควรระวังจากความรู้พื้นฐานที่ยังไม่ได้ทดสอบบน PC คือข้อมูล L2A ตั้งแต่ processing baseline 04.00 (ม.ค. 2022) มี offset −1000 ที่ต้องลบก่อนคำนวณ ส่วน PC เองยังมีสถานะ "preview" และไม่ได้ประกาศ rate limit ถ้าต้องการ NDVI เฉลี่ยทั้ง polygon คุณภาพสูง ให้อัปเกรดเป็น **Copernicus Data Space Statistical API** ผ่าน `/api/ndvi` บน Vercel ที่ถือ OAuth client secret ไว้ฝั่ง server (free tier 10,000 requests และ 10,000 PU ต่อเดือน) ([CDSE Statistical API](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Statistical.html), [CDSE Quotas](https://documentation.dataspace.copernicus.eu/Quotas.html))

ส่วนการแปลง NDVI เป็นสัญญาณสำหรับการหมุนเวียนพืช ORNL มี `MCD12Q2` (วันเริ่มเขียวและวันเริ่มเหลือง) ให้ดึงด้วย API เดียวกัน ([ORNL products](https://modis.ornl.gov/rst/api/v1/products)) เกณฑ์อื่นในบันทึกวิจัย เช่น NDVI < 0.25–0.3 ติดต่อกันหลาย composite แปลว่าแปลงว่างหรือ fallow, นับจำนวน peak ต่อปีเพื่อหาความเข้มของการปลูก และพืชยืนต้นอย่างยางหรือปาล์มที่ NDVI สูงคงที่ให้ถือว่าไม่ต้องหมุนเวียน ยังเป็น heuristic ที่ไม่มีแหล่งอ้างอิงด้านพืชไทย ต้องติดป้ายใน UI และปรับเทียบก่อนใช้จริง

## ดินและพืช: SoilGrids ใช้ได้แต่เปราะบาง ส่วนข้อมูลพืชต้องฝังเป็นตาราง static

**SoilGrids v2.0** เรียกได้ด้วย request เดียวที่ระบุ `property`, `depth` และ `value` ซ้ำได้หลายตัว ไม่ต้องใช้ key และมี CORS `*` ([SoilGrids OpenAPI](https://rest.isric.org/soilgrids/v2.0/openapi.json))

```
GET https://rest.isric.org/soilgrids/v2.0/properties/query?lon={lng}&lat={lat}
    &property=phh2o&property=soc&property=nitrogen&property=cec
    &property=clay&property=sand&property=silt&property=bdod
    &depth=0-5cm&depth=5-15cm&depth=15-30cm&value=mean
GET https://rest.isric.org/soilgrids/v2.0/classification/query?lon={lng}&lat={lat}&number_classes=3
```

ค่าที่ได้เป็น integer ที่ต้องหารด้วย `d_factor`: `phh2o` ÷10 ได้ pH, `soc` ÷10 ได้ g/kg, `nitrogen` ÷100 ได้ g/kg, `clay/sand/silt` ÷10 ได้ %, `cec` ÷10 ได้ cmol(c)/kg และ `bdod` ÷100 ได้ g/cm³ ([live response](https://rest.isric.org/soilgrids/v2.0/properties/query?lon=100.4747&lat=7.0086&property=phh2o&depth=0-5cm&value=mean)) ผลทดสอบมีความเสี่ยงสามด้าน ด้านแรก **พิกัดในตัวเมืองหาดใหญ่ได้ `mean: null` ทุก property** (ถูก mask เป็นพื้นที่เมือง) ขณะที่จุดชนบทห่างออกไป 5–10 กม. ได้ข้อมูลครบ เช่น pH 5.3, SOC 36.3 g/kg, clay 16% ซึ่งเป็น sandy loam และกลุ่มดิน Acrisols 65% ด้านที่สอง fair use มีเพียง **5 calls/นาที** และสถานะยังเป็น beta ไม่รับประกัน uptime ([rest.isric.org](https://rest.isric.org/)) ด้านที่สาม FAQ ของ ISRIC ระบุว่าบริการ "หยุดชั่วคราว" ซึ่งขัดกับผลทดสอบที่เรียกได้จริง ([SoilGrids FAQ](https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_02.html)) จึงต้องเรียกผ่าน Vercel แล้ว cache ใน Supabase ด้วยพิกัดที่ปัดเศษ (ความละเอียด 250 ม.) ถ้าได้ null ให้สุ่มจุดรอบๆ ในระยะ 250–500 ม. และควรเตรียม fallback ไว้ด้วย นอกจากนี้ **SoilGrids ไม่มี P และ K** และ N ที่ให้มาเป็น total N ไม่ใช่ N ที่พืชใช้ได้ ([OpenAPI](https://rest.isric.org/soilgrids/v2.0/openapi.json)) UI จึงต้องแสดงว่า "P/K: ต้องตรวจดิน" ห้ามแต่งตัวเลขขึ้นมา สูตรคะแนนสุขภาพดิน 0–100 ที่เสนอในบันทึกวิจัยเป็นการออกแบบเอง ยังไม่ใช่มาตรฐาน

ข้อมูลไทยยังไม่มี API ต่อพิกัด กรมพัฒนาที่ดินเผยแพร่ชุดข้อมูลชุดดินและกลุ่มดิน 62 กลุ่มผ่าน CKAN ([lddcatalog ldd_11_01](https://lddcatalog.ldd.go.th/en/dataset/ldd_11_01), [oss01](https://lddcatalog.ldd.go.th/en/dataset/oss01)) แต่ไม่พบ WMS หรือ REST สาธารณะ และไม่พบปฏิทินเพาะปลูกทางการในรูปแบบที่เครื่องอ่านได้ FAO GIEWS ให้ภาพรวมเพียงว่านาปีราว 80% เป็นนาน้ำฝนและเก็บเกี่ยวเสร็จภายในปลายมกราคม ([FAO GIEWS Thailand](https://www.fao.org/giews/countrybrief/country.jsp?code=THA)) ด้าน FAOSTAT API เดิม (`fenixservices.fao.org/faostat/api/v1`) **คืน HTTP 521** ในวันทดสอบ ขณะที่ FAO เปิด developer portal ใหม่เมื่อเมษายน 2026 ([FAO highlight](https://www.fao.org/statistics/highlights-archive/highlights-detail/faostat-launches-a-new-api-developer-portal-to-make-data-access-easier/en)) แต่ยังไม่ทราบ base URL ข้อมูลพืชทั้งหมดจึงควรเป็น**ตาราง static ใน Supabase** ได้แก่ช่วง pH ที่เหมาะสม ปริมาณฝนรายปี texture และความยาวรอบปลูกจาก ECOCROP (มี CSV ฉบับเต็มที่ [OpenCLIM/ecocrop](https://www.github.com/openclim/ecocrop)) เช่น ข้าวโพด pH 5.0–7.0, ปอเทือง 6.0–7.0, ถั่วเขียว 50–120 วัน และค่า Kc ของ FAO-56 เช่น ข้าวโพด Kc mid 1.20, ข้าว 1.20, ถั่วเหลือง 1.15 ([FAO-56 Ch. 6](https://www.fao.org/4/x0490e/x0490e0b.htm)) แนวทางที่ดีกว่าการใช้ตาราง "น้ำที่พืชต้องการ (mm)" แบบตายตัวคือให้แอปคำนวณ **ETc = Σ(Kc_stage × ET0 × days)** จาก `et0_fao_evapotranspiration` ของ Open-Meteo เพราะมีเพียงตัวเลขของข้าวโพด (500–800 mm/ฤดู) ที่ยืนยันกับ FAO ได้ ([FAO maize](https://www.fao.org/land-water/databases-and-software/crop-information/maize/fr/)) สำหรับเครดิตไนโตรเจนของพืชปุ๋ยสด มีผลทดลองไทยว่าถั่วพร้าเพิ่ม N ในดิน ~71 kg N/ha และปอเทือง ~65 kg N/ha ([CMU J.](https://www.thaiscience.info/Journals/Article/CMUJ/10887432.pdf))

## สถาปัตยกรรมเชื่อมต่อ: browser-first, Supabase cache และ Vercel เฉพาะงานที่มีความลับหรือ quota

การแบ่งหน้าที่ที่ได้จากหลักฐานข้างต้นเป็นดังนี้ เมื่อหน้า dashboard ของแปลงโหลด React เรียก Open-Meteo (forecast พร้อม `past_days=30` ครั้งเดียวได้ทั้งอากาศ ET0 และความชื้นดิน) และ NASA POWER daily กับ climatology ได้ตรงจาก browser แบบขนาน ข้อมูลที่ช้าหรือเปลี่ยนไม่บ่อยให้อ่านจาก Supabase ก่อน ได้แก่ NDVI/LST จาก ORNL (เปลี่ยนทุก 8–16 วัน), NDVI จาก Sentinel-2, คุณสมบัติดินจาก SoilGrids และ SMAP แล้วค่อยเติม cache เมื่อไม่มีข้อมูลหรือข้อมูลเก่าเกินกำหนด

| Route / งาน | หน้าที่ | Secret ใน Vercel env | Supabase table |
|---|---|---|---|
| Browser → Open-Meteo, POWER | อากาศ พยากรณ์ ฝน ความชื้นดิน (Tier 0) | ไม่มี | ไม่ต้องใช้ (หรือ cache ระยะสั้น) |
| `/api/soil?lat&lng` | เรียก SoilGrids ครั้งเดียวต่อแปลง สุ่มจุดรอบๆ เมื่อได้ null แปลงหน่วยและจัด texture เป็น light/medium/heavy | ไม่มี | `soil_cache(lat_round, lng_round, props jsonb, fetched_at)` |
| `/api/ndvi` + Vercel Cron รายสัปดาห์ | แบ่ง ORNL MODIS เป็นชุด ≤10 วันที่ เรียกขนาน และใช้ PC Sentinel-2 point query | ไม่มี (CDSE ต้องมี `CDSE_CLIENT_ID/SECRET`) | `vi_cache(plot_id, source, date, ndvi, reliability, lst_c)` |
| `/api/smap` + Cron poll | AppEEARS login, ส่ง task, poll และ parse CSV (Tier 1) | `EARTHDATA_USERNAME`, `EARTHDATA_PASSWORD` | `soil_moisture_cache(plot_id, source, date, sm_surface, sm_rootzone)` + `appeears_tasks` |
| `/api/imerg` (ถ้าทำ) | OPeNDAP subset ทีละวัน | `EARTHDATA_TOKEN` (อายุ 60 วัน) | `rain_cache` |
| ตาราง static | ECOCROP, FAO-56 Kc, N credit, ปฏิทินปลูก (กรอกเองจาก DOA/OAE) | — | `crops`, `crop_stages` |

ตัวแปรลับทุกตัว**ห้ามขึ้นต้นด้วย `VITE_`** เพราะ Vite จะฝังค่าลงใน bundle ฝั่ง client ส่วน EDL user token มีอายุ 60 วันและมีได้พร้อมกันไม่เกิน 2 อัน ([EDL user token docs](https://urs.earthdata.nasa.gov/documentation/for_users/user_token)) ขณะที่ AppEEARS ออก token ของตัวเองอายุ ~48 ชม. ผ่าน `/login` จึงควรเก็บ username/password ไว้แล้ว login ใหม่เมื่อได้ 403 ([AppEEARS API](https://appeears.earthdatacloud.nasa.gov/api/)) การสมัคร EDL และการตั้งค่า env เป็นงานที่นักพัฒนาต้องทำเอง ด้านโค้ด ควรรวมข้อมูลทุกแหล่งให้อยู่ในรูปร่างเดียว เช่น `{date, source, depth, value, unit}` เพื่อให้การเปลี่ยนจาก Open-Meteo/POWER ไปเป็น SMAP ในอนาคตเป็นแค่การเปลี่ยนแหล่งข้อมูล ไม่ต้องแก้ UI และต้องแสดงความซื่อตรงใน UI สามข้อ ได้แก่ ทุกแหล่ง snap ไปที่ grid 9–11 กม. (POWER คืนพิกัด 7.009, 100.475 ส่วน Open-Meteo คืน 6.9947, 100.4810) จึงเป็นค่าระดับภูมิภาค ต้องติดป้าย model/reanalysis ให้ถูกต้อง และต้องแสดง attribution ของ NASA POWER, Open-Meteo (CC BY 4.0) และ ORNL DAAC (doi:10.3334/ORNLDAAC/1600)

## บทสรุป

ข้อค้นพบที่เปลี่ยนแผนมากที่สุดคือ แหล่งที่ใช้คำว่า "ดาวเทียม NASA" ได้ตรงตัวที่สุด (SMAP, IMERG) กลับเป็นแหล่งที่เชื่อมต่อยากที่สุด ขณะที่แหล่งที่ใช้ได้ทันทีส่วนใหญ่เป็น model หรือ reanalysis ที่รับข้อมูลดาวเทียมเข้าไป (GEOS-IT, ERA5-Land) ทางที่ถูกต้องสำหรับ AstroAgri จึงไม่ใช่การรอให้ได้ข้อมูลดาวเทียมแท้ทุกตัว แต่คือการส่ง Tier 0 ออกไปก่อนพร้อมติดป้ายที่มาให้ซื่อตรง แล้วออกแบบ data layer ให้สลับไปใช้ SMAP และ Sentinel-2 ระดับ polygon ได้ภายหลัง สำหรับภาคใต้ของไทย เมฆมรสุมเป็นข้อจำกัดที่ใหญ่กว่าความละเอียดของภาพ เพราะ NDVI และ LST จาก optical หายไปเกือบทั้งฤดูที่ตัดสินใจเรื่องการปลูกพอดี สัญญาณที่แอปเชื่อถือได้ที่สุดช่วงนั้นจึงมาจากฝน ET0 และความชื้นดิน ไม่ใช่ NDVI

ความเสี่ยงในอนาคตอยู่ที่ความต่อเนื่องของบริการมากกว่าเรื่องค่าใช้จ่าย MODIS กำลังจะหยุดเก็บข้อมูล, FAOSTAT API เดิมล่ม, SoilGrids ยังเป็น beta ที่ประกาศพักบริการ และ Planetary Computer ยังเป็น preview ทั้งหมดนี้ชี้ไปที่หลักการเดียวกัน คือ Supabase ควรเป็น "แหล่งความจริง" ของแอป ไม่ใช่แค่ cache เมื่อข้อมูลถูกเก็บไว้ทุกครั้งที่ดึงได้ บริการต้นทางที่ล่มหรือปิดตัวจะทำให้กราฟหยุดอัปเดต แต่แอปยังทำงานต่อได้ และงานที่ยังขาดอยู่จริงคือข้อมูลเชิงพืชศาสตร์ของไทย (ปฏิทินปลูกรายภาค เกณฑ์ NDVI และความชื้นดินต่อพืช) ซึ่งไม่มี API ใดให้ได้ และต้องรวบรวมจากเอกสารของกรมวิชาการเกษตรและ สศก. เอง
