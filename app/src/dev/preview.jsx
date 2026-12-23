// หน้าตรวจหน้าตาปุ่มแก้วโดยไม่ต้องล็อกอิน — ใช้ตอน `npm run dev` เท่านั้น
// ไม่ถูก build ขึ้นเว็บจริง (vite build อ่านแค่ index.html)
import CheerMascot from '../components/CheerMascot.jsx'
import { createRoot } from 'react-dom/client'
import '../index.css'
import BidForm from '../components/BidForm.jsx'
import Board from '../components/Board.jsx'
import Login from '../components/Login.jsx'
import CreateTender from '../components/CreateTender.jsx'
import TenderList from '../components/TenderList.jsx'
import { Toasts, ICON } from '../components/bits.jsx'
import { useState } from 'react'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { GlassButton } from '@/components/liquid-glass/glass-button'

// Mockup ทั้งหน้า — markup เดียวกับ App.jsx (เมนูข้าง · แถบบนมือถือ · แถบล่างมือถือ)
// ข้อมูลเป็นของปลอม รูปแบบเดียวกับที่ฐานข้อมูลส่งให้ผู้ขายจริง (ชื่อคู่แข่ง/ไฟล์/หมายเหตุเป็น null)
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


const NAV = {
  supplier: [['list', 'ประกาศประมูล', ICON.list, 'ประกาศ'], ['mybids', 'ราคาของฉัน', ICON.tag, 'ราคาของฉัน']],
  buyer: [['dash', 'ภาพรวม', ICON.chart, 'ภาพรวม'], ['list', 'ประกาศประมูล', ICON.list, 'ประกาศ'],
          ['users', 'ผู้ใช้และผู้ขาย', ICON.tag, 'ผู้ใช้'], ['feed', 'ความเคลื่อนไหว', ICON.bolt, 'ฟีด']],
}

function Shell() {
  const [role, setRole] = useState(new URLSearchParams(location.search).get('role') === 'buyer' ? 'buyer' : 'supplier')
  const [view, setView] = useState('list')
  const [screen, setScreen] = useState(new URLSearchParams(location.search).get('screen') || 'app')
  const [creating, setCreating] = useState(screen === 'create')
  const items = NAV[role]
  const p = role === 'buyer' ? { ...profile, role: 'buyer', supplier_id: null, org: 'CJ Express', full_name: 'ฝ่ายจัดซื้อ' } : profile
  // ฝ่ายจัดซื้อเห็นชื่อบริษัทจริง (ผู้ขายเห็นเป็น null ตาม RLS)
  const names = { [A]: 'บจก. แอดดิน', [B]: 'บจก. ไอที พลัส', [ME]: 'Buum Company' }
  const tb = { ...t, bids: t.bids.map(b => ({ ...b, suppliers: { id: b.supplier_id, name: names[b.supplier_id] } })) }
  if (screen === 'login') return <Login />
  return (
    <div className="shell">
      {creating && <CreateTender suppliers={Object.entries(names).map(([id, name], i) => ({ id, code: `V-10${i}`, name }))}
                                 onClose={() => setCreating(false)} onCreated={() => setCreating(false)} />}
      <aside className="side">
        <div className="brand">
          <img className="logo" src="/cjx-logo.png" alt="CJx" />
          <span><b>ระบบประมูลจัดซื้อ</b><span className="dim" style={{ fontSize: '.72rem' }}>e-Bidding Portal</span></span>
        </div>
        <nav className="nav">
          <GlassTabs aria-label="เมนู" orientation="vertical" size="lg" className="w-full" highlightClassName="bg-[var(--surface)]"
                     value={view} onValueChange={setView}
                     options={items.map(([value, label, icon]) => ({ value, icon,
                       label: value === 'list' ? <>{label} <span className="badge">1</span></> : label }))} />
        </nav>
        <CheerMascot />
        <div className="whoami">
          <b style={{ fontSize: '.82rem' }}>{p.org}</b><span className="dim">{p.full_name}</span>
          <button className="btn sm block" onClick={() => { setRole(role === 'buyer' ? 'supplier' : 'buyer'); setView('list') }}>
            สลับดูฝั่ง{role === 'buyer' ? 'ผู้ขาย' : 'ฝ่ายจัดซื้อ'} (เฉพาะ mockup)</button>
          <button className="btn sm block" onClick={() => setScreen('login')}>ดูหน้าล็อกอิน</button>
        </div>
      </aside>
      <main className="main">
        <div className="mtop">
          <img className="logo sm" src="/cjx-logo.png" alt="CJx" />
          <b style={{ fontFamily: 'var(--font-d)', fontSize: '.9rem', flex: 1 }}>{p.org}</b>
        </div>
        <div className="page">
          {role === 'buyer' ? <>
            <TenderList tenders={[t]} profile={p} onOpen={() => {}} onCreate={() => setCreating(true)} />
            <div className="split">
              <Board t={tb} profile={p} />
              <div className="card pad stack">
                <span className="eyebrow">การดำเนินการของฝ่ายจัดซื้อ</span>
                <GlassButton size="md" material="tinted" className="bg-emerald-600 text-white w-full" icon={ICON.gavel} iconPosition="start">อนุมัติผู้ชนะ — บจก. แอดดิน</GlassButton>
                <button className="btn block">ดาวน์โหลดใบเปรียบเทียบ (CSV)</button>
              </div>
            </div>
          </> : <>
            <div className="pagehead"><div className="grow">
              <span className="eyebrow">{t.code}</span><h1>{t.title}</h1>
            </div></div>
            <div className="split">
              <BidForm t={t} profile={p} onDone={() => {}} />
              <Board t={t} profile={p} />
            </div>
          </>}
        </div>
      </main>
      <nav className="tabbar">
        <GlassTabs aria-label="เมนู" size="md" className="w-full" highlightClassName="bg-[var(--surface)]"
                   value={view} onValueChange={setView}
                   options={items.map(([value, label, icon, short]) => ({ value, icon, label: short, 'aria-label': label }))} />
      </nav>
      <Toasts />
    </div>
  )
}

createRoot(document.getElementById('root')).render(<Shell />)
