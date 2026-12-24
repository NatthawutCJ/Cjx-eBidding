// ---------- รูปแบบตัวเลข / วันที่ ----------
// วันที่ใช้รูปแบบ "1 Aug 26" ตามที่ตกลงไว้ — แก้ที่นี่ที่เดียวถ้าจะเปลี่ยนทั้งระบบ
export const MIN = 60000, HOUR = 3600000, DAY = 86400000

export const baht  = n => '฿' + Math.round(Number(n) || 0).toLocaleString('th-TH')
export const baht2 = n => '฿' + (Number(n) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const num   = n => (Number(n) || 0).toLocaleString('th-TH')
export const kb    = s => (s >= 1048576 ? (s / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((s || 0) / 1024)) + ' KB')
export const ext   = n => (String(n).split('.').pop() || 'file').slice(0, 4)

export const clock = ts => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const dmy   = ts => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })
export const stamp = ts => dmy(ts) + ' ' + clock(ts)
export const sameDay = ts => new Date(ts).toDateString() === new Date().toDateString()
export const when  = ts => (sameDay(ts) ? clock(ts) : stamp(ts))

export function cdText(ms) {
  if (ms <= 0) return 'ปิดรับแล้ว'
  const d = Math.floor(ms / DAY), h = Math.floor((ms % DAY) / HOUR)
  const m = Math.floor((ms % HOUR) / MIN), s = Math.floor((ms % MIN) / 1000)
  const p = n => String(n).padStart(2, '0')
  return d > 0 ? `${d} วัน ${p(h)}:${p(m)}:${p(s)}` : `${p(h)}:${p(m)}:${p(s)}`
}

// ---------- สถานะงาน / กติกาการมองเห็น (ต้องตรงกับ RLS ฝั่ง Postgres) ----------
export const statusOf = t =>
  t.cancelled_at ? 'cancelled'
  : t.awarded_bid_id ? 'awarded'
  : Date.now() > new Date(t.closes_at).getTime() ? 'closed'
  : Date.now() < new Date(t.opens_at).getTime() ? 'scheduled' : 'live'

export const STATUS_LABEL = { live:'กำลังประมูล', closed:'ปิดรับราคา', awarded:'ประกาศผลแล้ว',
  cancelled:'ยกเลิกแล้ว', scheduled:'ยังไม่เปิดรับ' }
export const statusLabel = t => STATUS_LABEL[statusOf(t)] || statusOf(t)
export const closingSoon = t => statusOf(t) === 'live' && new Date(t.closes_at) - Date.now() < 60 * MIN
export const canSeePrices = t => t.type === 'open' || !!t.unsealed_at

// ส่งเอกสารประกอบได้ภายใน 3 วันหลังปิดรับราคา (ทั้งงานปิดและเปิด) — แก้ตัวเลขนี้ที่เดียว
export const DOCS_GRACE_DAYS = 3
// เอกสารบังคับมีแค่ใบเสนอราคา ส่วน Spec เป็นของแถมที่ช่วยให้จัดซื้อตัดสินใจได้เร็วขึ้น
export const SPEC_NOTE = 'ถ้ามี Spec สินค้า / แคตตาล็อก / รายละเอียดทางเทคนิค โปรดแนบมาด้วย'
export const docsDueAt = t => new Date(t.closes_at).getTime() + DOCS_GRACE_DAYS * DAY

// ---------- ต่อเวลาอัตโนมัติ (ต้องตรงกับ c_window / c_extend / c_rounds ใน submit_bid() — 25_extend_max.sql) ----------
export const LAST_MINUTES = 1
export const EXTEND_MINUTES = 5
export const MAX_ROUNDS = 12           // 12 รอบ × 5 นาที = ต่อรวมกันได้ไม่เกิน 60 นาทีหลังเวลาปิดที่ตั้งไว้
export function extendNote(closesAt, used = 0) {
  const left = Math.max(0, MAX_ROUNDS - used), max = MAX_ROUNDS * EXTEND_MINUTES
  if (!left) return `ต่อเวลาครบ ${max} นาทีแล้ว ปิดรับ ${stamp(closesAt)} แน่นอน`
  const at = closesAt ? new Date(closesAt).getTime() : NaN
  const latest = Number.isFinite(at) ? ` ปิดช้าสุด ${stamp(at + left * EXTEND_MINUTES * MIN)}` : ''
  return `มีคนเสนอราคาใน ${LAST_MINUTES} นาทีสุดท้าย ระบบต่อเวลาให้อีก ${EXTEND_MINUTES} นาที จนไม่มีใครสู้ รวมไม่เกิน ${max} นาทีหลังเวลาปิดที่ตั้งไว้${latest}`
}

export const bidTotal = b => Number(b.total) || 0

// ---------- ราคารายรายการ: ของฉันเทียบกับคู่แข่งที่ต่ำสุดในรายการนั้น ----------
// ใช้เฉพาะตอนที่เห็นราคากันได้ (canSeePrices) — งานปิดราคา RLS ไม่ส่งใบของรายอื่นมาอยู่แล้ว
const unitPrice = (bid, itemId) =>
  Number((bid?.bid_lines || []).find(l => l.item_id === itemId)?.unit_price) || 0
export function itemStanding(t, supplierId, itemId) {
  const mine = unitPrice(t.bids.find(b => b.supplier_id === supplierId), itemId)
  const rivals = t.bids.filter(b => b.supplier_id !== supplierId)
    .map(b => unitPrice(b, itemId)).filter(p => p > 0)
  return { mine, rival: rivals.length ? Math.min(...rivals) : 0 }
}
