import { motion } from 'framer-motion'
import { AlertTriangle, CloudRain, Cloud, CloudSun, Sun } from 'lucide-react'
import { Card, Header, Skeleton, rise, stagger } from '../components/ui'
import { MONTHS, mockPlans } from '../data/mock'
import type { CalendarTask } from '../data/types'
import { getTasks, setTaskDone } from '../lib/api'
import { usePlotLocation, useWeather } from '../lib/useSite'
import { useAsync } from '../lib/useAsync'
import { useApp } from '../state/AppState'
import { useSettings } from '../state/Settings'

const BAR_COLORS = ['bg-[#d6e8c6]', 'bg-peach', 'bg-sky', 'bg-[#e7ebe8]']
const weatherIcon = { sun: Sun, cloud: Cloud, rain: CloudRain }
/** WMO weather code → icon */
const iconFor = (code: number): keyof typeof weatherIcon => (code <= 1 ? 'sun' : code < 51 ? 'cloud' : 'rain')

function TaskRow({ task, index, onToggle }: { task: CalendarTask; index: number; onToggle: () => void }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 + index * 0.07, type: 'spring', stiffness: 260, damping: 26 }}
      className="border-t border-line first:border-t-0"
    >
      <button onClick={onToggle} className="flex w-full items-start gap-3 py-3 text-left" aria-pressed={task.done}>
        <motion.span
          animate={{ backgroundColor: task.done ? '#2f6b3a' : '#ffffff', borderColor: task.done ? '#2f6b3a' : '#c9d0cb' }}
          whileTap={{ scale: 0.8 }}
          className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2"
        >
          <svg viewBox="0 0 12 12" className="size-3">
            <motion.path
              d="M2.5 6.2 5 8.5 9.5 3.5"
              fill="none"
              stroke="#fff"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: task.done ? 1 : 0 }}
              transition={{ duration: 0.25 }}
            />
          </svg>
        </motion.span>
        <span className="flex-1">
          <motion.span
            className="relative inline-block text-[14px] font-semibold"
            initial={false}
            animate={{ color: task.done ? '#6b756f' : '#17201b' }}
          >
            {task.title}
            <motion.span
              className="absolute top-[55%] left-0 h-[1.5px] bg-muted"
              initial={false}
              animate={{ width: task.done ? '100%' : '0%' }}
            />
          </motion.span>
          <span className="block text-[12px] text-muted">{task.due}</span>
        </span>
      </button>
    </motion.li>
  )
}

export default function CalendarPage() {
  const { activePlan } = useApp()
  const { t, td, fmtTemp, locale } = useSettings()
  const ym = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' })
  const range = `${ym.format(new Date(2026, 10, 1))} – ${ym.format(new Date(2027, 9, 1))}`
  const plan = mockPlans.find((p) => p.code === activePlan) ?? mockPlans[0]
  const tasks = useAsync(getTasks)
  const { at } = usePlotLocation()
  const weather = useWeather(at)
  const { fmtRain } = useSettings()
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  const days7 = weather.data?.days ?? null
  const days5 = days7?.slice(0, 5) ?? null

  const alert = (() => {
    if (!days7) return null
    const total = Math.round(days7.reduce((a, d) => a + d.precipMm, 0))
    const fmt = (mm: number) => `${Math.round(fmtRain(mm).value * 10) / 10}`
    const heavy = days7.slice(0, 5).find((d) => d.precipMm >= 20)
    if (heavy) {
      return { tone: 'warn' as const, title: t('cal.heavyRain', { mm: fmt(heavy.precipMm), day: weekday.format(new Date(heavy.date)) }), body: t('cal.heavyRainBody') }
    }
    if (total < 10) return { tone: 'warn' as const, title: t('cal.dry', { mm: fmt(total) }), body: t('cal.dryBody') }
    return { tone: 'ok' as const, title: t('cal.normal', { mm: fmt(total) }), body: t('cal.normalBody') }
  })()

  const used = plan.steps.reduce((m, s) => Math.max(m, s.start + s.length), 0)
  const rows = [...plan.steps, { crop: 'พักดิน', period: '', start: used, length: 12 - used }]

  const toggle = (id: string) => {
    tasks.setData((list) => list?.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) ?? list)
    const t = tasks.data?.find((x) => x.id === id)
    if (t) setTaskDone(id, !t.done)
  }

  const doneCount = tasks.data?.filter((t) => t.done).length ?? 0

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="pb-6">
      <Header title={t('cal.title')} subtitle={t('cal.subtitle', { c: plan.code, range })} />
      <div className="space-y-3 px-4">
        {weather.loading ? (
          <Skeleton className="h-[62px] rounded-2xl" />
        ) : alert ? (
          <motion.div
            variants={rise}
            initial="hidden"
            animate="show"
            className={`flex gap-2.5 rounded-2xl border px-3.5 py-3 ${
              alert.tone === 'ok' ? 'border-brand-2/25 bg-brand-tint' : 'border-amber-line bg-amber'
            }`}
          >
            <motion.span
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 1.6, repeat: Infinity }}
              className={`mt-0.5 ${alert.tone === 'ok' ? 'text-brand-2' : 'text-amber-ink'}`}
            >
              {alert.tone === 'ok' ? <CloudSun size={17} /> : <AlertTriangle size={17} />}
            </motion.span>
            <div>
              <p className="text-[14px] font-semibold">{alert.title}</p>
              <p className="text-[12.5px] text-muted">{alert.body}</p>
            </div>
          </motion.div>
        ) : null}

        <Card>
          <h2 className="mb-3 text-[15px] font-semibold">{t('cal.timeline', { a: td(MONTHS[0]), b: td(MONTHS[11]) })}</h2>
          <div className="mb-1 grid grid-cols-[70px_1fr] gap-2">
            <span />
            <div className="grid grid-cols-12 text-center text-[8.5px] text-faint">
              {MONTHS.map((m) => <span key={m} className="truncate">{td(m).replace(/\./g, '').slice(0, 3)}</span>)}
            </div>
          </div>
          <ul className="space-y-2.5">
            {rows.map((s, i) => (
              <li key={s.crop} className="grid grid-cols-[70px_1fr] items-center gap-2">
                <span className="text-[12.5px] font-medium">{td(s.crop)}</span>
                <div className="relative h-6 rounded-lg bg-bg">
                  {s.length > 0 && (
                    <motion.div
                      className={`absolute inset-y-0 rounded-lg ${BAR_COLORS[i] ?? BAR_COLORS[3]}`}
                      style={{ left: `${(s.start / 12) * 100}%`, transformOrigin: 'left' }}
                      initial={{ width: 0 }}
                      animate={{ width: `${(s.length / 12) * 100}%` }}
                      transition={{ delay: 0.2 + i * 0.15, type: 'spring', stiffness: 90, damping: 18 }}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
          {/* today marker */}
          <div className="mt-2 grid grid-cols-[70px_1fr] gap-2">
            <span />
            <div className="relative h-3">
              <motion.span
                className="absolute top-0 -translate-x-1/2 text-[9px] font-semibold text-brand-2"
                style={{ left: `${(0.4 / 12) * 100}%` }}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 }}
              >
                ▲ {t('cal.today')}
              </motion.span>
            </div>
          </div>
        </Card>

        <Card className="pb-1">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">{t('cal.todo')}</h2>
            {tasks.data && (
              <span className="text-[12px] text-muted">
                <motion.span key={doneCount} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="inline-block font-semibold text-brand">
                  {t('cal.done', { n: doneCount, total: tasks.data.length })}
                </motion.span>
              </span>
            )}
          </div>
          {tasks.loading || !tasks.data ? (
            <div className="space-y-2 py-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
          ) : (
            <ul>
              {tasks.data.map((task, i) => (
                <TaskRow
                  key={task.id}
                  index={i}
                  task={{ ...task, title: td(task.title, { crop: td(plan.steps[0].crop) }), due: td(task.due) }}
                  onToggle={() => toggle(task.id)}
                />
              ))}
            </ul>
          )}
        </Card>

        <motion.div variants={rise} className="grid grid-cols-5 gap-1.5">
          {(days5 ?? Array.from({ length: 5 }, () => null)).map((d, i) =>
            d ? (
              <motion.div
                key={d.date}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                whileTap={{ scale: 0.94 }}
                title={`${d.precipMm} mm`}
                className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 ${d.precipMm >= 10 ? 'bg-sky text-sky-ink' : 'bg-surface'}`}
              >
                <span className="text-[11px]">{weekday.format(new Date(d.date))}</span>
                {(() => {
                  const icon = iconFor(d.code)
                  const Icon = weatherIcon[icon]
                  return (
                    <motion.span
                      animate={icon === 'sun' ? { rotate: 360 } : { y: [0, -2, 0] }}
                      transition={icon === 'sun' ? { duration: 12, repeat: Infinity, ease: 'linear' } : { duration: 2, repeat: Infinity }}
                    >
                      <Icon size={17} strokeWidth={1.8} />
                    </motion.span>
                  )
                })()}
                <span className="text-[14px] font-bold">{Math.round(fmtTemp(d.tMax).value)}°</span>
                <span className="text-[9.5px] opacity-75">{Math.round(fmtRain(d.precipMm).value * 10) / 10} {fmtRain(d.precipMm).unit}</span>
              </motion.div>
            ) : (
              <Skeleton key={i} className="h-[96px] rounded-2xl" />
            ),
          )}
        </motion.div>
        <p className="text-center text-[10.5px] text-faint">Open-Meteo forecast (CC BY 4.0)</p>
      </div>
    </motion.div>
  )
}
