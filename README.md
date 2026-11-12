# AstroAgri — วางแผนพืชหมุนเวียนจากข้อมูลดาวเทียม

Mobile-first web app (React + Vite + Tailwind v4 + Framer Motion) 5 หน้าจอ:

| หน้า | Route | สิ่งที่ทำได้ |
|---|---|---|
| ฟาร์ม · ตั้งค่าแปลง | `/` | แตะแผนที่เพื่อย้ายหมุด, เลือกพืช/ชนิดดิน/เป้าหมาย, บันทึก |
| ข้อมูล · ดาวเทียมและดิน | `/data` | ฝน/ความชื้น/อุณหภูมิ, สุขภาพดิน N-P-K, กราฟความชื้น 30 วัน |
| แผนพืช | `/plans` | เลือกแผน A/B/C แล้วเพิ่มลงปฏิทิน |
| จำลอง | `/simulate` | เปรียบเทียบแผนกับการปลูกซ้ำ, สลับ 3/5 ปี |
| ปฏิทิน | `/calendar` | ไทม์ไลน์ตามแผนที่เลือก, เช็กลิสต์งาน, พยากรณ์อากาศ |

## รันในเครื่อง

```bash
npm install
npm run dev
```

## ข้อมูล (Supabase)

ตอนนี้แอปใช้ **ข้อมูลตัวอย่าง** (`src/data/mock.ts`) ทั้งหมด
เมื่อพร้อมเชื่อม Supabase:

1. สร้างโปรเจกต์ Supabase แล้วรัน `supabase/migrations/20261112000000_init.sql`
2. คัดลอก `.env.example` เป็น `.env` แล้วใส่ `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY`
3. ทุกฟังก์ชันใน `src/lib/api.ts` จะอ่านจาก Supabase ก่อน ถ้าตารางว่างหรือเกิด error จะกลับไปใช้ mock

> นโยบาย RLS ใน migration เปิดให้ anon อ่าน/เขียนได้สำหรับช่วงต้นแบบเท่านั้น ต้องเปลี่ยนเป็น policy ตาม `auth.uid()` ก่อนใช้งานจริง

## Deploy (Vercel)

Import repo จาก GitHub ใน Vercel → Framework: **Vite** (build `npm run build`, output `dist`)
ใส่ env `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` ใน Project Settings
`vercel.json` ตั้ง rewrite ให้ทุก route ไปที่ `index.html` แล้ว
