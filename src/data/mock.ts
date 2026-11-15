import type {
  AppNotification, CalendarTask, PlanCode, Plot, RotationPlan, SatelliteSnapshot, Simulation, WeatherDay,
} from './types'

/** previous-season crop (multi choice + free text); 'ไม่ได้ปลูก' = left fallow */
export const CROP_OPTIONS = ['ข้าวโพด', 'มันสำปะหลัง', 'ข้าว', 'อ้อย', 'ถั่วเหลือง', 'ถั่วเขียว', 'ข้าวฟ่าง', 'ไม่ได้ปลูก']
/** '' = use SoilGrids satellite texture */
export const SOIL_OPTIONS = ['', 'ดินทราย', 'ดินร่วน', 'ดินเหนียว']
export const SOIL_BUCKET: Record<string, 'light' | 'medium' | 'heavy'> = { 'ดินทราย': 'light', 'ดินร่วน': 'medium', 'ดินเหนียว': 'heavy' }
export const GOAL_OPTIONS = ['เพิ่มไนโตรเจน', 'ประหยัดน้ำ', 'รายได้เร็ว']
export const MONTHS = ['พ.ย.', 'ธ.ค.', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.']

export const mockPlot: Plot = {
  id: 'plot-01',
  name: 'แปลง 01',
  farmName: 'ไร่ศรีวัลเลย์',
  areaRai: 12,
  lat: 7.05002,
  lng: 100.39999,
  crops: ['ข้าวโพด'],
  soilType: '',
  goals: ['เพิ่มไนโตรเจน', 'ประหยัดน้ำ'],
  polygon: [
    [7.0505, 100.39928],
    [7.05062, 100.40058],
    [7.04988, 100.40078],
    [7.0494, 100.40005],
    [7.0497, 100.3993],
  ],
}

export const mockSatellite: SatelliteSnapshot = {
  rainForecastMm: 32,
  soilMoisturePct: 28,
  surfaceTempC: 26.4,
  soil: { score: 78, delta: 6, n: 42, p: 68, k: 74, ph: 6.2, organicPct: 2.8 },
  moisture30d: [28, 28.6, 29.2, 29.4, 28.8, 27.9, 27.2, 27.6, 28.4, 29.6, 30.4, 30.9, 30.6, 30.1, 29.5, 29.0, 28.6, 28.3, 28.1, 27.9, 27.8, 28.2, 28.6, 28.9, 29.1, 28.8, 28.4, 28.2, 28.6, 29.0],
  moistureLabels: ['11 ต.ค.', '25 ต.ค.', '10 พ.ย.'],
  source: 'ข้อมูลจาก NASA GPM · SMAP · MODIS อัปเดต 10 พ.ย. 09:40',
  updatedAt: '2026-11-10T09:40:00+07:00',
}

export const mockPlans: RotationPlan[] = [
  {
    code: 'A',
    matchPct: 95,
    steps: [
      { crop: 'ถั่วเหลือง', period: 'พ.ย.–ก.พ.', start: 0, length: 4 },
      { crop: 'ปอเทือง', period: 'มี.ค.–พ.ค.', start: 4, length: 3 },
      { crop: 'ข้าวโพด', period: 'มิ.ย.–ก.ย.', start: 7, length: 4 },
    ],
    tagline: 'คืนไนโตรเจน · ประหยัดน้ำ −40%',
    reason: 'ถั่วเหลืองช่วยคืนไนโตรเจนให้ดิน และใช้น้ำน้อยกว่าพืชอื่นประมาณ 40%',
  },
  {
    code: 'B',
    matchPct: 86,
    steps: [
      { crop: 'ถั่วพร้า', period: 'พ.ย.–ม.ค.', start: 0, length: 3 },
      { crop: 'ข้าวฟ่าง', period: 'ก.พ.–พ.ค.', start: 3, length: 4 },
      { crop: 'ข้าวโพด', period: 'มิ.ย.–ก.ย.', start: 7, length: 4 },
    ],
    tagline: 'ทนแล้งได้ดี · ประหยัดน้ำ −24%',
    reason: 'ถั่วพร้าและข้าวฟ่างทนแล้ง เหมาะกับช่วงฝนน้อย ลดการใช้น้ำราว 24%',
  },
  {
    code: 'C',
    matchPct: 84,
    steps: [
      { crop: 'ถั่วเขียว', period: 'พ.ย.–ม.ค.', start: 0, length: 3 },
      { crop: 'ปอเทือง', period: 'ก.พ.–เม.ย.', start: 3, length: 3 },
      { crop: 'ข้าวโพด', period: 'พ.ค.–ส.ค.', start: 6, length: 4 },
    ],
    tagline: 'เก็บเกี่ยวไว · รายได้ +12%',
    reason: 'ถั่วเขียวอายุสั้น เก็บเกี่ยวได้เร็ว ทำให้มีรายได้ระหว่างพักแปลงเพิ่มขึ้นราว 12%',
  },
]

export const mockSimulations: Record<PlanCode, Simulation> = {
  A: {
    soilHealth: { plan: [55, 62, 70, 77, 84], mono: [55, 51, 47, 43, 38], delta: 10 },
    water: [
      { crop: 'ถั่วเหลือง', mono: 1500, plan: 1050 },
      { crop: 'ปอเทือง', mono: 1550, plan: 950 },
      { crop: 'ข้าวโพด', mono: 1650, plan: 1150 },
    ],
    waterDelta: -28,
    yield: { plan: [0.42, 0.55, 0.68, 0.84, 1.0], mono: [0.42, 0.43, 0.42, 0.41, 0.4], delta: 11 },
  },
  B: {
    soilHealth: { plan: [55, 59, 64, 69, 74], mono: [55, 51, 47, 43, 38], delta: 7 },
    water: [
      { crop: 'ถั่วพร้า', mono: 1500, plan: 1200 },
      { crop: 'ข้าวฟ่าง', mono: 1550, plan: 1100 },
      { crop: 'ข้าวโพด', mono: 1650, plan: 1300 },
    ],
    waterDelta: -24,
    yield: { plan: [0.42, 0.5, 0.6, 0.72, 0.84], mono: [0.42, 0.43, 0.42, 0.41, 0.4], delta: 8 },
  },
  C: {
    soilHealth: { plan: [55, 58, 62, 66, 70], mono: [55, 51, 47, 43, 38], delta: 5 },
    water: [
      { crop: 'ถั่วเขียว', mono: 1500, plan: 1250 },
      { crop: 'ปอเทือง', mono: 1550, plan: 1000 },
      { crop: 'ข้าวโพด', mono: 1650, plan: 1400 },
    ],
    waterDelta: -18,
    yield: { plan: [0.42, 0.58, 0.7, 0.8, 0.92], mono: [0.42, 0.43, 0.42, 0.41, 0.4], delta: 12 },
  },
}

export const mockTasks: CalendarTask[] = [
  { id: 't1', title: 'ไถกลบพืชตระกูลถั่ว', due: '10–12 พ.ย.', done: false },
  { id: 't2', title: 'หว่านเมล็ด{crop}', due: '13 พ.ย.', done: false },
  { id: 't3', title: 'ตรวจความชื้นดิน', due: 'ทุกสัปดาห์', done: true },
]

export const mockWeather: WeatherDay[] = [
  { day: 'จ.', icon: 'sun', temp: 28 },
  { day: 'อ.', icon: 'sun', temp: 29 },
  { day: 'พ.', icon: 'cloud', temp: 30 },
  { day: 'พฤ.', icon: 'rain', temp: 31, rainy: true },
  { day: 'ศ.', icon: 'rain', temp: 30, rainy: true },
]

export const mockNotifications: AppNotification[] = [
  { id: 'n1', tone: 'warn', title: 'ฝนตกหนักใน 5 วัน', body: 'เหมาะกับการไถกลบพืชตระกูลถั่วทำปุ๋ยพืชสด', time: '5 นาทีที่แล้ว' },
  { id: 'n2', tone: 'info', title: 'ข้อมูลดาวเทียมอัปเดตแล้ว', body: 'ความชื้นดินแปลง 01 อยู่ที่ 28%', time: '2 ชม.' },
  { id: 'n3', tone: 'ok', title: 'สุขภาพดินดีขึ้น +6', body: 'คะแนนรวมเพิ่มเป็น 78/100', time: 'เมื่อวาน' },
]
