// หน้าตรวจหน้าตาปุ่มแก้วโดยไม่ต้องล็อกอิน — ใช้ตอน `npm run dev` เท่านั้น
// ไม่ถูก build ขึ้นเว็บจริง (vite build อ่านแค่ index.html)
import { createRoot } from 'react-dom/client'
import '../index.css'
import BidForm from '../components/BidForm.jsx'
import Board from '../components/Board.jsx'
import Login from '../components/Login.jsx'
import TenderList from '../components/TenderList.jsx'
import { Toasts, ICON } from '../components/bits.jsx'
import { useState } from 'react'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { GlassButton } from '@/components/liquid-glass/glass-button'

// เมนูแก้ว — markup เดียวกับ App.jsx (ข้าง: aside.side > nav.nav · มือถือ: nav.tabbar)
function NavDemo() {
  const [v, setV] = useState('list')
  const items = [['dash','ภาพรวม',ICON.chart,'ภาพรวม'],['list','ประกาศประมูล',ICON.list,'ประกาศ'],['users','ผู้ใช้และผู้ขาย',ICON.tag,'ผู้ใช้'],['feed','ความเคลื่อนไหว',ICON.bolt,'ฟีด']]
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: '1rem', alignItems: 'start' }}>
      <aside className="side" style={{ display: 'block', position: 'static', height: 'auto' }}>
        <nav className="nav">
          <GlassTabs aria-label="เมนู" orientation="vertical" size="lg" className="w-full" highlightClassName="bg-[var(--surface)]"
                     value={v} onValueChange={setV}
                     options={items.map(([value,label,icon]) => ({ value, icon, label: value === 'list' ? <>{label} <span className="badge">1</span></> : label }))} />
        </nav>
      </aside>
      <div className="stack">
        <div className="card pad stack glass-stage">
          <span className="eyebrow">การดำเนินการของฝ่ายจัดซื้อ</span>
          <GlassButton size="md" tint={0.55} className="glass-primary w-full">อนุมัติผู้ชนะ — Addin</GlassButton>
        </div>
        <div id="tabbar-demo" style={{ maxWidth: 375, border: '1px solid var(--line)', borderRadius: 12, padding: '.3rem', background: 'var(--surface)' }}>
          <GlassTabs aria-label="เมนู" size="md" className="w-full" highlightClassName="bg-[var(--surface)]"
                     value={v} onValueChange={setV}
                     options={items.map(([value,label,icon,short]) => ({ value, icon, label: short, 'aria-label': label }))} />
        </div>
      </div>
    </div>
  )
}

const ME = 'sup-me', A = 'sup-a', B = 'sup-b'
const now = Date.now()
const items = [
  { id: 'i1', name: 'Lenovo ThinkBook E14 G9', spec: 'Intel Ultra 5, RAM 16GB, SSD 512GB', qty: 50, unit: 'เครื่อง', sort: 0 },
  { id: 'i2', name: 'Lenovo ThinkPad E14 G8', spec: 'Ryzen AI 5, RAM 16GB, SSD 512GB', qty: 50, unit: 'เครื่อง', sort: 1 },
]
// ใบของคู่แข่งตามที่ RLS ส่งให้ผู้ขายจริง: ไม่มีชื่อบริษัท ไม่มีไฟล์ ไม่มีหมายเหตุ
const bid = (id, sid, total, ver, mine) => ({
  id, supplier_id: sid, total, version: ver, submitted_at: new Date(now - 6e5).toISOString(),
  note: mine ? 'ยืนราคา 30 วัน' : null,
  bid_lines: mine ? [{ item_id: 'i1', unit_price: 36000 }, { item_id: 'i2', unit_price: 38000 }] : [],
  bid_files: mine ? [{ id: 'f1', file_name: 'quote.pdf', file_path: 'x', size_bytes: 1e5 }] : [],
  suppliers: mine ? { id: sid, code: 'V-1001', name: 'Buum Company' } : null,
})
const t = {
  id: 't1', code: 'RFQ_2026_12_004', title: 'Lenovo ThinkBook / ThinkPad Laptop', type: 'open',
  opens_at: new Date(now - 864e5).toISOString(), closes_at: new Date(now + 3 * 3600e3).toISOString(),
  unsealed_at: null, awarded_bid_id: null, cancelled_at: null,
  items, required_docs: [{ id: 'd1', label: 'ใบเสนอราคาลงนาม (PDF)', sort: 0 }],
  bids: [bid('b1', A, 3600000, 3), bid('b2', ME, 3700000, 2, true), bid('b3', B, 3820000, 1)],
  bid_count: 3, hammer_supplier_id: A, my_hammer_state: 'other', target_price: null, tender_invites: [],
}
const profile = { id: 'u1', role: 'supplier', supplier_id: ME, full_name: 'Chatnapa', org: 'Buum Company' }

createRoot(document.getElementById('root')).render(
  <div className="page" style={{ maxWidth: 1100, margin: '0 auto' }}>
    <h1>เมนู + ปุ่มหลัก</h1>
    <NavDemo />
    <h1 style={{ marginTop: '2rem' }}>ตัวอย่างหน้าผู้ขาย · งานเปิดราคา</h1>
    <div className="split">
      <BidForm t={t} profile={profile} onDone={() => {}} />
      <Board t={t} profile={profile} />
    </div>
    <h1 style={{ marginTop: '2rem' }}>หัวรายการประกาศ · ฝ่ายจัดซื้อ</h1>
    <TenderList tenders={[t]} profile={{ ...profile, role: 'buyer', supplier_id: null }} onOpen={() => {}} onCreate={() => {}} />
    <h1 style={{ marginTop: '2rem' }}>หน้าล็อกอิน</h1>
    <Login />
    <Toasts />
  </div>
)
