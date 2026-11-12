/**
 * Crop requirements from FAO ECOCROP (via the OpenCLIM/ecocrop copy of the database)
 * and growing periods from FAO Irrigation & Drainage Paper 56.
 * Rain values are annual-rainfall suitability (mm/yr), not seasonal crop water need.
 */
import type { TextureBucket } from '../lib/datasources'
import type { RotationPlan } from './types'

export interface CropReq {
  phOpt: [number, number]
  phAbs: [number, number]
  rainOpt: [number, number]
  rainAbs: [number, number]
  textureOpt: TextureBucket[]
  textureAbs: TextureBucket[]
  cycleDays: number
  legume: boolean
}

const ALL: TextureBucket[] = ['light', 'medium', 'heavy']

export const CROPS: Record<string, CropReq> = {
  'ข้าวโพด': { phOpt: [5, 7], phAbs: [4.5, 8.5], rainOpt: [600, 1200], rainAbs: [400, 1800], textureOpt: ['medium'], textureAbs: ALL, cycleDays: 125, legume: false },
  'มันสำปะหลัง': { phOpt: [5.5, 8], phAbs: [4, 9], rainOpt: [1000, 1500], rainAbs: [500, 5000], textureOpt: ['medium', 'light'], textureAbs: ALL, cycleDays: 300, legume: false },
  'ข้าว': { phOpt: [5, 8], phAbs: [3.5, 9], rainOpt: [1500, 2000], rainAbs: [1000, 4000], textureOpt: ALL, textureAbs: ALL, cycleDays: 150, legume: false },
  'อ้อย': { phOpt: [5, 8], phAbs: [4.5, 9], rainOpt: [1500, 2000], rainAbs: [1000, 5000], textureOpt: ALL, textureAbs: ALL, cycleDays: 365, legume: false },
  'ถั่วเหลือง': { phOpt: [5.5, 6.5], phAbs: [4.5, 8.4], rainOpt: [600, 1500], rainAbs: [450, 1800], textureOpt: ['medium'], textureAbs: ALL, cycleDays: 85, legume: true },
  'ปอเทือง': { phOpt: [6, 7], phAbs: [5, 8.4], rainOpt: [500, 1500], rainAbs: [200, 4300], textureOpt: ['medium'], textureAbs: ['medium', 'light'], cycleDays: 60, legume: true },
  'ถั่วพร้า': { phOpt: [5, 6], phAbs: [4.3, 8], rainOpt: [800, 2000], rainAbs: [600, 4300], textureOpt: ALL, textureAbs: ALL, cycleDays: 120, legume: true },
  'ข้าวฟ่าง': { phOpt: [5.5, 7.5], phAbs: [5, 8], rainOpt: [400, 600], rainAbs: [300, 700], textureOpt: ['heavy', 'medium'], textureAbs: ALL, cycleDays: 130, legume: false },
  'ถั่วเขียว': { phOpt: [5.5, 6.2], phAbs: [4.3, 8.3], rainOpt: [650, 900], rainAbs: [500, 1250], textureOpt: ['medium'], textureAbs: ALL, cycleDays: 75, legume: true },
}

/** 1 inside the optimal range, falling to 0.3 at the absolute limits, 0.1 outside. */
function rangeScore(v: number, opt: [number, number], abs: [number, number]) {
  if (v >= opt[0] && v <= opt[1]) return 1
  if (v < abs[0] || v > abs[1]) return 0.1
  const [edge, limit] = v < opt[0] ? [opt[0], abs[0]] : [opt[1], abs[1]]
  return 1 - 0.7 * Math.abs(v - edge) / Math.abs(edge - limit || 1)
}

export interface SiteFacts {
  ph: number | null
  bucket: TextureBucket | null
  annualRainMm: number | null
  goals: string[]
}

export interface PlanScore {
  pct: number
  basedOnRealData: boolean
}

/** Suitability of each crop to the site, averaged per plan, plus goal bonuses. */
export function scorePlan(plan: RotationPlan, site: SiteFacts): PlanScore {
  const crops = plan.steps.map((s) => CROPS[s.crop]).filter(Boolean)
  if (!crops.length || (site.ph == null && site.annualRainMm == null)) return { pct: plan.matchPct, basedOnRealData: false }

  const suit = crops.map((c) => {
    const parts: number[] = []
    if (site.ph != null) parts.push(rangeScore(site.ph, c.phOpt, c.phAbs))
    if (site.annualRainMm != null) parts.push(rangeScore(site.annualRainMm, c.rainOpt, c.rainAbs))
    if (site.bucket) parts.push(c.textureOpt.includes(site.bucket) ? 1 : c.textureAbs.includes(site.bucket) ? 0.7 : 0.3)
    return parts.reduce((a, b) => a + b, 0) / parts.length
  })
  let score = suit.reduce((a, b) => a + b, 0) / suit.length

  const legumes = crops.filter((c) => c.legume).length
  if (site.goals.includes('เพิ่มไนโตรเจน')) score += 0.04 * legumes
  if (site.goals.includes('ประหยัดน้ำ')) {
    const avgRainNeed = crops.reduce((a, c) => a + (c.rainOpt[0] + c.rainOpt[1]) / 2, 0) / crops.length
    score += 0.08 * (1 - lerp01(avgRainNeed, 600, 1500))
  }
  if (site.goals.includes('รายได้เร็ว')) score += 0.08 * (1 - lerp01(crops[0].cycleDays, 60, 150))

  return { pct: Math.round(Math.min(99, Math.max(30, 40 + 55 * score))), basedOnRealData: true }
}

const lerp01 = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)))
