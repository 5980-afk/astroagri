import { motion } from 'framer-motion'
import { CloudRain, Droplet, ExternalLink, Leaf, Thermometer } from 'lucide-react'
import type { ReactNode } from 'react'
import { CountUp } from '../components/charts/CountUp'
import { Gauge, MeterBar } from '../components/charts/Gauge'
import { LineChart } from '../components/charts/LineChart'
import { Badge, Card, Header, PrimaryButton, Skeleton, StickyCta, rise, stagger } from '../components/ui'
import { useNavigate } from 'react-router-dom'
import type { Key } from '../i18n/dict'
import { topsoilSeries, type DayValue } from '../lib/datasources'
import { useClimatology, useNdvi, usePlotLocation, usePower, useSoil, useWeather } from '../lib/useSite'
import { useSettings } from '../state/Settings'

function Stat({ icon, bg, value, decimals = 0, unit, label, loading }: {
  icon: ReactNode; bg: string; value: number | null; decimals?: number; unit: string; label: string; loading: boolean
}) {
  return (
    <motion.div variants={rise} whileTap={{ scale: 0.96 }} className="rounded-[18px] border border-line bg-surface p-3">
      <span className={`grid size-7 place-items-center rounded-lg ${bg}`}>{icon}</span>
      <div className="mt-2.5 h-[22px] leading-none">
        {loading ? (
          <Skeleton className="h-5 w-12" />
        ) : value == null ? (
          <span className="text-[18px] font-bold text-faint">—</span>
        ) : (
          <>
            <CountUp value={value} decimals={decimals} className="text-[22px] font-bold" />
            <span className="ml-0.5 text-[10px] text-muted">{unit}</span>
          </>
        )}
      </div>
      <p className="mt-1.5 text-[10.5px] text-muted">{label}</p>
    </motion.div>
  )
}

function NoData() {
  const { t } = useSettings()
  return <p className="py-6 text-center text-[12.5px] text-muted">{t('data.noData')}</p>
}

/** first / middle / last date labels for a series */
function useEdgeLabels(series: DayValue[]) {
  const { locale } = useSettings()
  const f = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' })
  if (!series.length) return []
  const pick = [series[0], series[Math.floor(series.length / 2)], series[series.length - 1]]
  return pick.map((d) => f.format(new Date(d.date)))
}

const lerp = (v: number, a: number, b: number) => Math.max(0, Math.min(100, ((v - a) / (b - a)) * 100))

export default function DataPage() {
  const { t, td, fmtTemp, fmtRain, rain: rainUnit, num } = useSettings()
  const { plot, at } = usePlotLocation()
  const nav = useNavigate()
  const weather = useWeather(at)
  const power = usePower(at)
  const clim = useClimatology(at)
  const soil = useSoil(at)
  const ndvi = useNdvi(at)

  const rain7 = weather.data ? fmtRain(weather.data.days.reduce((a, d) => a + d.precipMm, 0)) : null
  const surface = weather.data?.surfaceTempC != null ? fmtTemp(weather.data.surfaceTempC) : null
  const top = topsoilSeries(power.data)
  const wet = top.values
  const rain30 = power.data?.rain ?? []
  const wetLatest = wet.length ? wet[wet.length - 1].value : null
  const wetLabels = useEdgeLabels(wet)
  const nd = ndvi.data ?? []
  const ndLabels = useEdgeLabels(nd)
  const ndLatest = nd.length ? nd[nd.length - 1].value : null
  const ndStatus: Key | null = ndLatest == null ? null : ndLatest >= 0.6 ? 'data.ndviHigh' : ndLatest >= 0.35 ? 'data.ndviMid' : 'data.ndviLow'
  const s = soil.data

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-1 flex-col">
      <Header title={t('data.title')} subtitle={plot ? `${td(plot.name)} · ${td(plot.farmName)}` : '…'} />
      <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-1 flex-col gap-3 px-4">
        <div className="grid grid-cols-3 gap-2">
          <Stat
            icon={<CloudRain size={15} className="text-sky-ink" />} bg="bg-sky" loading={weather.loading}
            value={rain7?.value ?? null} decimals={rainUnit === 'in' ? 2 : 0} unit={rain7?.unit ?? ''} label={t('data.rain7')}
          />
          <Stat
            icon={<Droplet size={15} className="text-brand-2" />} bg="bg-brand-tint" loading={power.loading}
            value={wetLatest} unit="%" label={t('data.topsoil')}
          />
          <Stat
            icon={<Thermometer size={15} className="text-amber-ink" />} bg="bg-amber" loading={weather.loading}
            value={surface?.value ?? null} decimals={1} unit={surface?.unit ?? ''} label={t('data.surfaceTemp')}
          />
        </div>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">{t('data.soilHealth')}</h2>
            <Badge>SoilGrids</Badge>
          </div>
          {soil.loading ? (
            <Skeleton className="h-28" />
          ) : !s ? (
            <NoData />
          ) : (
            <>
              <div className="flex items-center gap-4">
                <Gauge value={s.score} />
                <ul className="flex-1 space-y-3 text-[12.5px]">
                  {([
                    [t('data.totalN'), s.nGkg, 'g/kg', lerp(s.nGkg, 0.5, 2), 2],
                    [t('data.soc'), s.socGkg, 'g/kg', lerp(s.socGkg, 5, 20), 1],
                    [t('data.cec'), s.cec, 'cmol/kg', lerp(s.cec, 3, 25), 1],
                  ] as const).map(([label, v, unit, pct, d], i) => (
                    <li key={label} className="flex items-center gap-2">
                      <span className="flex-1">{label}</span>
                      <MeterBar value={pct} delay={0.3 + i * 0.12} />
                      <span className="w-[62px] text-right">
                        <b>{num(v, d)}</b> <span className="text-[9.5px] text-muted">{unit}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-3 text-[12px] text-muted">
                {t('data.phTexture', { ph: num(s.ph, 1), texture: t(`tex.${s.texture}` as Key), sand: s.sand, clay: s.clay })}
              </p>
              <p className="mt-1 text-[11px] text-faint">{t('data.pkNote')}</p>
              {s.shifted && <p className="mt-1 text-[11px] text-amber-ink">{t('data.shifted')}</p>}
            </>
          )}
        </Card>

        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">{t('data.moistureNasa')}</h2>
            <span className="ml-auto mr-1.5"><Badge>{top.source === 'smap' ? 'SMAP' : 'POWER'}</Badge></span>
            {wet.length > 0 && (
              <Badge tone="blue">{t('data.avg', { v: Math.round(wet.reduce((a, b) => a + b.value, 0) / wet.length) })}</Badge>
            )}
          </div>
          {power.loading ? (
            <Skeleton className="h-36" />
          ) : wet.length < 2 ? (
            <NoData />
          ) : (
            <LineChart
              min={0}
              max={100}
              yTicks={[0, 25, 50, 75, 100]}
              yFormat={(v) => (v === 0 ? '0' : `${v}%`)}
              xLabels={wetLabels}
              dots
              series={[{ values: wet.map((d) => d.value), color: '#1f4a27', fill: true }]}
            />
          )}
          {top.source === 'smap' && power.data?.smapVol != null && (
            <p className="mt-2 text-[11.5px] text-muted">
              {t('data.smapNote', { v: num(power.data.smapVol, 2), n: wet.length })}
            </p>
          )}
          {rain30.length > 0 && (
            <p className="mt-1 text-[11.5px] text-muted">
              {t('data.rain30', {
                v: `${num(fmtRain(rain30.reduce((a, d) => a + d.value, 0)).value)} ${fmtRain(0).unit}`,
                src: power.data?.rainSource === 'gpm' ? 'NASA GPM IMERG' : 'NASA POWER',
              })}
            </p>
          )}
          {clim.data && (
            <p className="mt-1 text-[11.5px] text-muted">
              {t('data.annualRain', { v: `${num(fmtRain(clim.data.annualRainMm).value)} ${fmtRain(clim.data.annualRainMm).unit}` })}
            </p>
          )}
        </Card>

        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
              <Leaf size={15} className="text-brand-2" /> {t('data.ndvi')}
            </h2>
            {ndLatest != null && <Badge>{num(ndLatest, 2)}</Badge>}
          </div>
          {ndvi.loading ? (
            <div className="space-y-2">
              <Skeleton className="h-32" />
              <p className="text-center text-[11.5px] text-muted">{t('data.ndviLoading')}</p>
            </div>
          ) : nd.length < 2 ? (
            <NoData />
          ) : (
            <>
              <LineChart
                min={0}
                max={1}
                yTicks={[0, 0.25, 0.5, 0.75, 1]}
                xLabels={ndLabels}
                dots
                series={[{ values: nd.map((d) => d.value), color: '#2f6b3a', fill: true }]}
              />
              {ndStatus && <p className="mt-2 text-[12px] text-muted">{t(ndStatus)}</p>}
            </>
          )}
        </Card>

        <motion.div variants={rise} className="rounded-[18px] border border-line bg-surface/60 px-4 py-3 text-[11px] text-muted">
          <p className="mb-1 font-semibold text-ink">{t('data.sources')}</p>
          <ul className="space-y-0.5">
            {[
              ...(power.data?.rainSource === 'gpm' ? [['NASA GPM IMERG Late Daily (0.1°)', 'https://gpm.nasa.gov/data/imerg']] : []),
              ...(top.source === 'smap' ? [['NASA SMAP L3 Enhanced (SPL3SMP_E, 9 km)', 'https://smap.jpl.nasa.gov']] : []),
              ['NASA POWER · MERRA-2/GEOS model (GWETTOP, PRECTOTCORR)', 'https://power.larc.nasa.gov'],
              ['ISRIC SoilGrids v2.0', 'https://soilgrids.org'],
              ['NASA MODIS Terra MOD13Q1 NDVI · ORNL DAAC', 'https://modis.ornl.gov'],
              ['Open-Meteo (CC BY 4.0)', 'https://open-meteo.com'],
            ].map(([label, href]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-brand">
                  {label} <ExternalLink size={10} />
                </a>
              </li>
            ))}
          </ul>
        </motion.div>

        <StickyCta>
          <PrimaryButton onClick={() => nav('/plans')}>{t('data.toPlans')} →</PrimaryButton>
        </StickyCta>
      </motion.div>
    </motion.div>
  )
}
