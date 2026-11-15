/**
 * TerraSequence decision engine.
 *
 * Score = ECOCROP site suitability (pH, texture, annual rain)
 *       + Rule 1 nutrient recovery  (heavy-N previous crop → legume first)
 *       + Rule 2 water balance       (dry soil → drop high-water crops, favour drought-tolerant)
 *       + Rule 3 break the cycle     (don't repeat the previous crop)
 *       + Rule 4 low soil N          (SoilGrids total N < 1 g/kg → more legumes)
 *       + farmer goals
 * Every rule that fires adds a human-readable reason, so the ranking is explainable.
 */
import { CROPS, waterNeed, type CropReq } from '../data/crops'
import type { RotationPlan } from '../data/types'
import type { TextureBucket } from './datasources'

export interface DecisionInputs {
  previousCrops: string[]
  goals: string[]
  ph: number | null
  bucket: TextureBucket | null
  soilN: number | null // g/kg total N (SoilGrids)
  annualRainMm: number | null // NASA POWER climatology
  topsoilWetness: number | null // % saturation, 30-day mean (NASA POWER GWETTOP)
  rain30dMm: number | null // NASA POWER PRECTOTCORR, last 30 days
}

export type MoistureState = 'dry' | 'ok' | 'wet'

/** Thresholds are heuristics: <50 % saturation or <50 mm/30 d = dry; >85 % = wet. */
export function moistureState(i: Pick<DecisionInputs, 'topsoilWetness' | 'rain30dMm'>): MoistureState | null {
  if (i.topsoilWetness == null && i.rain30dMm == null) return null
  if ((i.topsoilWetness != null && i.topsoilWetness < 50) || (i.rain30dMm != null && i.rain30dMm < 50)) return 'dry'
  if (i.topsoilWetness != null && i.topsoilWetness > 85) return 'wet'
  return 'ok'
}

export interface Reason {
  ok: boolean
  key: string // i18n key under 'why.*'
  vars: Record<string, string | number>
  crops?: string[] // Thai crop names to be translated and joined into {crops}
}

export interface Decision {
  plan: RotationPlan
  pct: number
  reasons: Reason[]
  excluded: string[] // crops flagged as unsuitable under current water conditions
}

function rangeScore(v: number, opt: [number, number], abs: [number, number]) {
  if (v >= opt[0] && v <= opt[1]) return 1
  if (v < abs[0] || v > abs[1]) return 0.1
  const [edge, limit] = v < opt[0] ? [opt[0], abs[0]] : [opt[1], abs[1]]
  return 1 - (0.7 * Math.abs(v - edge)) / Math.abs(edge - limit || 1)
}

function siteFit(c: CropReq, i: DecisionInputs) {
  const parts: number[] = []
  if (i.ph != null) parts.push(rangeScore(i.ph, c.phOpt, c.phAbs))
  if (i.annualRainMm != null) parts.push(rangeScore(i.annualRainMm, c.rainOpt, c.rainAbs))
  if (i.bucket) parts.push(c.textureOpt.includes(i.bucket) ? 1 : c.textureAbs.includes(i.bucket) ? 0.7 : 0.3)
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0.75
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

export function decide(plan: RotationPlan, i: DecisionInputs): Decision {
  const names = plan.steps.map((s) => s.crop).filter((n) => CROPS[n])
  const crops = names.map((n) => CROPS[n])
  const reasons: Reason[] = []
  const excluded: string[] = []
  if (!crops.length) return { plan, pct: plan.matchPct, reasons, excluded }

  // Site suitability (ECOCROP)
  const fits = crops.map((c) => siteFit(c, i))
  let score = fits.reduce((a, b) => a + b, 0) / fits.length
  const good = names.filter((_, k) => fits[k] >= 0.8)
  const poor = names.filter((_, k) => fits[k] < 0.6)
  if (poor.length) reasons.push({ ok: false, key: 'why.sitePoor', vars: { ph: i.ph ?? '–' }, crops: poor })
  else if (good.length) reasons.push({ ok: true, key: 'why.siteGood', vars: { ph: i.ph ?? '–' }, crops: good })

  // Rule 1 — nutrient recovery
  const first = names[0]
  const firstReq = crops[0]
  const heavyPrev = i.previousCrops.filter((p) => CROPS[p]?.nDemand === 'high')
  if (heavyPrev.length) {
    if (firstReq.legume) {
      score += 0.14
      reasons.unshift({ ok: true, key: 'why.legumeAfterHeavy', vars: {}, crops: [heavyPrev[0], first] })
    } else if (firstReq.nDemand === 'high') {
      score -= 0.15
      reasons.unshift({ ok: false, key: 'why.heavyAfterHeavy', vars: {}, crops: [heavyPrev[0], first] })
    }
  }

  // Rule 3 — break the cycle
  if (i.previousCrops.includes(first)) {
    score -= 0.1
    reasons.push({ ok: false, key: 'why.sameCrop', vars: {}, crops: [first] })
  }

  // Rule 2 — water balance (NASA POWER soil wetness + 30-day rain)
  const state = moistureState(i)
  const m = i.topsoilWetness != null ? Math.round(i.topsoilWetness) : '–'
  const r = i.rain30dMm != null ? Math.round(i.rain30dMm) : '–'
  if (state === 'dry') {
    const thirsty = names.filter((_, k) => waterNeed(crops[k]) === 'high' && !crops[k].droughtTolerant)
    const tough = crops.filter((c) => c.droughtTolerant).length / crops.length
    excluded.push(...thirsty)
    score += 0.08 * tough - 0.2 * (thirsty.length / crops.length)
    reasons.push(
      thirsty.length
        ? { ok: false, key: 'why.dryThirsty', vars: { m, r }, crops: thirsty }
        : { ok: true, key: 'why.dryTough', vars: { m, r } },
    )
  } else if (state === 'ok') {
    reasons.push({ ok: true, key: 'why.moistOk', vars: { m, r } })
  } else if (state === 'wet') {
    const sensitive = names.filter((_, k) => crops[k].droughtTolerant && waterNeed(crops[k]) === 'low')
    score -= 0.05 * (sensitive.length / crops.length)
    reasons.push(
      sensitive.length
        ? { ok: false, key: 'why.wetSensitive', vars: { m }, crops: sensitive }
        : { ok: true, key: 'why.wetOk', vars: { m } },
    )
  }

  // Rule 4 — low soil nitrogen
  const legumes = crops.filter((c) => c.legume).length
  if (i.soilN != null && i.soilN < 1) {
    score += 0.05 * legumes
    reasons.push({ ok: legumes > 0, key: 'why.lowN', vars: { n: i.soilN, k: legumes } })
  }

  // Farmer goals
  if (i.goals.includes('เพิ่มไนโตรเจน')) score += 0.03 * legumes
  if (i.goals.includes('ประหยัดน้ำ')) {
    const low = crops.filter((c) => waterNeed(c) !== 'high').length / crops.length
    score += 0.06 * low
  }
  if (i.goals.includes('รายได้เร็ว')) score += 0.06 * (1 - clamp01((firstReq.cycleDays - 60) / 90))

  const pct = Math.round(Math.min(99, Math.max(30, 40 + 55 * score)))
  return { plan: { ...plan, matchPct: pct }, pct, reasons: reasons.slice(0, 4), excluded }
}
