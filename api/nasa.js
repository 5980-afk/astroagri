// Vercel Function: NASA GPM IMERG rainfall + SMAP soil moisture for one point.
//
//   GET /api/nasa?lat=7.05&lng=100.40
//   → { gpm: [{date, value /* mm/day */}], smap: [{date, value /* m³/m³ */}] }
//
// Granules are discovered through NASA CMR (public), then only the single pixel over
// the plot is read through Earthdata Cloud OPeNDAP, authenticated with an Earthdata
// Login bearer token kept in the EARTHDATA_TOKEN environment variable (never sent to
// the browser). Responses are cached on Vercel's CDN for 6 hours per location.

const CMR = 'https://cmr.earthdata.nasa.gov/search/granules.json'
const GPM = { short_name: 'GPM_3IMERGDL', version: '07' } // IMERG Late Run, daily, 0.1°
const SMAP = { short_name: 'SPL3SMP_E', version: '006' } // SMAP L3 Enhanced, daily, 9 km EASE-Grid 2.0

const day = (d) => d.toISOString().slice(0, 10)

async function granules({ short_name, version }, days) {
  const end = new Date()
  const start = new Date(end.getTime() - days * 864e5)
  const url =
    `${CMR}?short_name=${short_name}&version=${version}&page_size=100&sort_key=start_date` +
    `&temporal=${day(start)}T00:00:00Z,${day(end)}T23:59:59Z`
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`CMR ${res.status}`)
  const { feed } = await res.json()
  return feed.entry
    .map((e) => ({
      date: e.time_start.slice(0, 10),
      opendap: e.links?.find((l) => l.href?.startsWith('https://opendap.earthdata.nasa.gov/'))?.href,
    }))
    .filter((g) => g.opendap)
}

/**
 * Read one cell from an OPeNDAP granule (DAP4 CSV). Hyrax returns an empty value for a
 * single-element selection, so we ask for two cells along the last axis and keep the right one.
 * Response looks like: "Dataset: …\n/var[0][0], 2.45, 0.87\n".
 */
async function readCell(base, varPath, index, lastSize, token) {
  const last = index[index.length - 1]
  const start = last + 1 < lastSize ? last : last - 1
  const ce = varPath + index.slice(0, -1).map((i) => `[${i}]`).join('') + `[${start}:${start + 1}]`
  const res = await fetch(`${base}.dap.csv?dap4.ce=${encodeURIComponent(ce)}`, {
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'manual',
  })
  if (!res.ok) throw new Error(`OPeNDAP ${res.status}`)
  const line = (await res.text()).split('\n').find((l) => l.startsWith('/'))
  const vals = line?.split(',').slice(1).map((v) => Number(v.trim()))
  const v = vals?.[last - start]
  if (v == null || !Number.isFinite(v)) throw new Error('OPeNDAP: no value')
  return v
}

/** Run async jobs with limited concurrency, keeping successes only. */
async function pool(items, limit, fn) {
  const out = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        try { out[i] = await fn(items[i]) } catch { out[i] = undefined }
      }
    }),
  )
  return out
}

/* ---------- EASE-Grid 2.0 global 9 km (EPSG:6933) row/col for SMAP ---------- */
function ease2_9km(lat, lng) {
  const a = 6378137.0
  const e = 0.0818191908426215
  const e2 = e * e
  const k0 = Math.cos((30 * Math.PI) / 180) / Math.sqrt(1 - e2 * Math.sin((30 * Math.PI) / 180) ** 2)
  const q = (phi) => {
    const s = Math.sin(phi)
    return (1 - e2) * (s / (1 - e2 * s * s) - (1 / (2 * e)) * Math.log((1 - e * s) / (1 + e * s)))
  }
  const x = a * k0 * ((lng * Math.PI) / 180)
  const y = (a * q((lat * Math.PI) / 180)) / (2 * k0)
  const cell = 9008.055210146
  const ncols = 3856
  const nrows = 1624
  const col = Math.floor((x + (ncols / 2) * cell) / cell)
  const row = Math.floor(((nrows / 2) * cell - y) / cell)
  return [Math.min(nrows - 1, Math.max(0, row)), Math.min(ncols - 1, Math.max(0, col))]
}

async function gpmSeries(lat, lng, token) {
  const list = await granules(GPM, 32)
  const lonI = Math.min(3599, Math.floor((lng + 180) / 0.1))
  const latI = Math.min(1799, Math.floor((lat + 90) / 0.1))
  const vals = await pool(list, 10, (g) => readCell(g.opendap, '/precipitation', [0, lonI, latI], 1800, token))
  return list
    .map((g, i) => ({ date: g.date, value: vals[i] }))
    .filter((d) => d.value != null && d.value >= 0 && d.value < 2000)
    .map((d) => ({ date: d.date, value: +d.value.toFixed(2) }))
    .slice(-30)
}

async function smapSeries(lat, lng, token) {
  const list = await granules(SMAP, 14)
  const [row, col] = ease2_9km(lat, lng)
  const read = (g) =>
    Promise.allSettled(
      ['AM', 'PM'].map((p) =>
        readCell(
          g.opendap,
          `/Soil_Moisture_Retrieval_Data_${p}/soil_moisture${p === 'PM' ? '_pm' : ''}`,
          [row, col],
          3856,
          token,
        ),
      ),
    ).then((r) => r.map((x) => (x.status === 'fulfilled' ? x.value : null)).filter((v) => v != null && v >= 0 && v <= 0.7))
  const vals = await pool(list, 8, read)
  return list
    .map((g, i) => ({ date: g.date, v: vals[i] ?? [] }))
    .filter((d) => d.v.length)
    .map((d) => ({ date: d.date, value: +(d.v.reduce((a, b) => a + b, 0) / d.v.length).toFixed(3) }))
}

export async function GET(request) {
  const token = process.env.EARTHDATA_TOKEN
  const u = new URL(request.url)
  const lat = Number(u.searchParams.get('lat'))
  const lng = Number(u.searchParams.get('lng'))
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return Response.json({ error: 'bad_location' }, { status: 400 })
  }
  if (!token) return Response.json({ error: 'no_token' }, { status: 503, headers: { 'cache-control': 'no-store' } })

  const [gpm, smap] = await Promise.allSettled([gpmSeries(lat, lng, token), smapSeries(lat, lng, token)])
  const body = {
    gpm: gpm.status === 'fulfilled' && gpm.value.length ? gpm.value : null,
    smap: smap.status === 'fulfilled' && smap.value.length ? smap.value : null,
  }
  const ok = body.gpm || body.smap
  return Response.json(body, {
    status: ok ? 200 : 502,
    headers: { 'cache-control': ok ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'no-store' },
  })
}

