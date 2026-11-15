/**
 * Crop requirements: pH / rainfall / texture from FAO ECOCROP (OpenCLIM/ecocrop copy),
 * growing periods from FAO Irrigation & Drainage Paper 56.
 * nDemand / droughtTolerant are general agronomic classes used by the decision rules.
 */
import type { TextureBucket } from '../lib/datasources'

export type Level = 'high' | 'medium' | 'low'

export interface CropReq {
  phOpt: [number, number]
  phAbs: [number, number]
  rainOpt: [number, number] // annual rainfall suitability, mm/yr
  rainAbs: [number, number]
  textureOpt: TextureBucket[]
  textureAbs: TextureBucket[]
  cycleDays: number
  legume: boolean // fixes atmospheric N
  nDemand: Level // how much soil N the crop removes
  droughtTolerant: boolean
}

const ALL: TextureBucket[] = ['light', 'medium', 'heavy']

export const CROPS: Record<string, CropReq> = {
  'ข้าวโพด': { phOpt: [5, 7], phAbs: [4.5, 8.5], rainOpt: [600, 1200], rainAbs: [400, 1800], textureOpt: ['medium'], textureAbs: ALL, cycleDays: 125, legume: false, nDemand: 'high', droughtTolerant: false },
  'มันสำปะหลัง': { phOpt: [5.5, 8], phAbs: [4, 9], rainOpt: [1000, 1500], rainAbs: [500, 5000], textureOpt: ['medium', 'light'], textureAbs: ALL, cycleDays: 300, legume: false, nDemand: 'high', droughtTolerant: true },
  'ข้าว': { phOpt: [5, 8], phAbs: [3.5, 9], rainOpt: [1500, 2000], rainAbs: [1000, 4000], textureOpt: ALL, textureAbs: ALL, cycleDays: 150, legume: false, nDemand: 'medium', droughtTolerant: false },
  'อ้อย': { phOpt: [5, 8], phAbs: [4.5, 9], rainOpt: [1500, 2000], rainAbs: [1000, 5000], textureOpt: ALL, textureAbs: ALL, cycleDays: 365, legume: false, nDemand: 'high', droughtTolerant: false },
  'ถั่วเหลือง': { phOpt: [5.5, 6.5], phAbs: [4.5, 8.4], rainOpt: [600, 1500], rainAbs: [450, 1800], textureOpt: ['medium'], textureAbs: ALL, cycleDays: 85, legume: true, nDemand: 'low', droughtTolerant: false },
  'ปอเทือง': { phOpt: [6, 7], phAbs: [5, 8.4], rainOpt: [500, 1500], rainAbs: [200, 4300], textureOpt: ['medium'], textureAbs: ['medium', 'light'], cycleDays: 60, legume: true, nDemand: 'low', droughtTolerant: true },
  'ถั่วพร้า': { phOpt: [5, 6], phAbs: [4.3, 8], rainOpt: [800, 2000], rainAbs: [600, 4300], textureOpt: ALL, textureAbs: ALL, cycleDays: 120, legume: true, nDemand: 'low', droughtTolerant: true },
  'ข้าวฟ่าง': { phOpt: [5.5, 7.5], phAbs: [5, 8], rainOpt: [400, 600], rainAbs: [300, 700], textureOpt: ['heavy', 'medium'], textureAbs: ALL, cycleDays: 130, legume: false, nDemand: 'medium', droughtTolerant: true },
  'ถั่วเขียว': { phOpt: [5.5, 6.2], phAbs: [4.3, 8.3], rainOpt: [650, 900], rainAbs: [500, 1250], textureOpt: ['medium'], textureAbs: ALL, cycleDays: 75, legume: true, nDemand: 'low', droughtTolerant: true },
}

/** Water need class from the crop's optimal annual rainfall (ECOCROP). */
export function waterNeed(c: CropReq): Level {
  const mid = (c.rainOpt[0] + c.rainOpt[1]) / 2
  return mid >= 1400 ? 'high' : mid <= 900 ? 'low' : 'medium'
}
