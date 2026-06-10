# ประเมินผลการเรียนรู้ (Reflection After Class)

ระบบสะท้อนผลหลังเรียน (Reflection After Class) สื่อการเรียนรู้ปฏิสัมพันธ์เพื่อให้อาจารย์ประจำวิชารับทราบจุดและประเด็นเข้าใจ หรือข้อติดขัดของนักศึกษาในแต่และคาบเรียนแบบเรียลไทม์ พร้อมขับเคลื่อนความเข้าใจอย่างยืดหยุ่น ยั่งยืน และปลอดภัย

---

## ฟีเจอร์หลัก (Core Features)

- **สำรวจและสร้างบทเรียนใหม่ (New Classroom Sessions)**: กำหนดคำถามสะท้อนผลประจำวิชา พร้อมสร้างหน้าคิวอาร์โค้ด (QR Code) และรหัส PIN 6 หลักของคาบเรียนโดยอัตโนมัติ
- **สะท้อนความเห็นแบบมีโครงสร้าง (Structured Feedback Form)**: นักศึกษาป้อนความคิดเห็นผ่านแบบฟอร์ม (จำกัดความยาว 10 - 500 อักษร ป้องกันข้อมูลสแปม)
- **แผงแสดงผลและส่งออกข้อมูล (Dashboard & Export)**: สำหรับอาจารย์เข้าดูสถิติ, ข้อมูลข้อคิดเห็นพร้อมกราฟสรุป รวมทั้งสามารถดาวน์โหลดส่งออกข้อมูลเป็นไฟล์ Excel (.csv) ได้ง่ายดาย
- **ระบบความปลอดภัยแบบสิทธิ์สมาธิ (Robust Role-Based Rules)**: รักษาความเป็นส่วนตัวผ่าน Firebase Security Rules ป้องกันการสวมรอยหรือส่งข้อคิดเห็นซ้ำซ้อน

---

## โครงสร้างโปรเจกต์ (Project Structure Setup)

โปรเจกต์ได้รับการจัดระเบียบแบบผู้เชี่ยวชาญ คัดแยกโครงสร้างไฟล์ออกอย่างเหมาะสม:

```bash
src/
├── components/          # Shared UI Components (Header, QR Scanner Modals)
├── pages/               # Page-level route views (Home, Join, New Session, Dashboard, Error pages)
├── firebase/            # Firebase direct initialization, credentials processing & error boundaries
├── styles/              # Global css imports with Tailwind CSS integration
├── types.ts             # Direct TypeScript declarations
└── main.tsx             # System entrypoint
```

---

## ขั้นตอนการติดตั้งและการพัฒนาภายในเครื่อง (Local Development Setup)

### 1. ติดตั้งไลบรารี Dependencies
โคลนโปรเจกต์นี้และใช้คำสั่งด้านล่างเพื่อทำการติดตั้ง node_modules:
```bash
npm install
```

### 2. กำหนดค่าตัวแปรสภาพแวดล้อม (Environment Variables)
คัดลอกไฟล์ `.env.example` เพื่อสร้างไฟล์ `.env` สำหรับเก็บข้อมูล Firebase ของคุณ:
```bash
cp .env.example .env
```
เพิ่มรายละเอียดข้อมูลเชื่อมต่อ Firebase ของคุณลงในไฟล์ `.env` ที่สร้างขึ้นใหม่:
```env
VITE_FIREBASE_API_KEY="ค่า API Key ของคุณ"
VITE_FIREBASE_AUTH_DOMAIN="โดเมนการยืนยันตัวตนของคุณ.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="รหัสไอดีโปรเจกต์ของคุณ"
VITE_FIREBASE_APP_ID="รหัสแอปพลิเคชันไอดีของคุณ"
```

### 3. รันโปรเจกต์เวอร์ชันเพื่อทดสอบภายในเครื่อง (Local run)
รันเซิร์ฟเวอร์สำหรับการพัฒนาภายในเครื่อง (Development Server) ผ่านพอร์ต 3000:
```bash
npm run dev
```
เปิดบราวเซอร์เพื่อเยี่ยมชมแอปได้ที่: [http://localhost:3000](http://localhost:3000)

---

## การเตรียมพร้อมทางฝั่งโปรดักชัน (Build Readiness)

ก่อนดำเนินขั้นตอน Deploy, ทำการรันกระบวนการตรวจวิเคราะห์ความถูกต้องและเตรียมพร้อม build package:

```bash
# ตรวจสอบ TypeScript ชนิดตัวแปรและการทำงานของ Component
npm run lint

# สร้างไฟล์ Distribution Static สำหรับการ Deploy
npm run build
```

ไฟล์ static จะถูกสร้างขึ้นมาสะสมที่ไดเรกทอรี `dist/` เรียบร้อยพร้อมใช้งาน

---

## การอัปสตรีมและนำเว็บขึ้นระบบระบบจริงบน Netlify (Deploy to Netlify)

แอปพลิเคชันออกแบบมารองรับการสะท้อนผลแบบ Client-side Direct (No-Server/Serverless) ทำให้สามารถโฮสต์บน **Netlify** ได้อย่างง่ายดายโดยไม่มีค่าใช้จ่ายและใช้งานได้รวดเร็วที่สุด:

### 1. การรองรับ URL Refresh
โปรเจกต์มีไฟล์อ้างอิงความปลอดภัยกฎการส่งทางเลี่ยงหน้าเว็บตั้งค่าเป็นกรณีพิเศษที่ `/public/_redirects` เรียบร้อยแล้ว:
```text
/* /index.html 200
```
ช่วยให้นักศึกษาและอาจารย์กดรีเฟรชหน้าเว็บ (F5 / Refresh) หรือแชร์ลิงก์ URL คาบเรียนตรงตามพารามิเตอร์ ได้สมบูรณ์แบบโดยไม่ติดปัญหา Error 404 ของทางฝั่งเซิร์ฟเวอร์โฮสต์

### 2. วิธีการเชื่อมโยงระบบเข้ากับ Netlify UI
1. ลงชื่อเข้าใช้งานแผงควบคุมหลัก **Netlify.com**
2. เลือกปุ่ม **"Add new site"** -> **"Import from an existing project"** 
3. เชื่อมโยงบัญชีและเลือก Repository **GitHub** ของแอปพลิเคชันนี้
4. ระบุข้อมูลการตั้งค่าขั้นตอนสร้าง (Build settings):
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
5. ไปที่แท็บเมนู **Site Configuration** -> **Environment variables** จากนั้นกด **Add Variable** เพื่อระบุ Environment Secrets สำหรับโปรดักชัน:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
6. กด **Trigger deploy** เพื่อทำการพับลิชเริ่มเปิดให้บริการระบบสะท้อนความเห็นของคุณอย่างเป็นทางการ!
