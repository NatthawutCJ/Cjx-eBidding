// ภาพเคลื่อนไหวในหน้าล็อกอิน: ใบเสนอราคา 4 ใบถูกฟิล์มใสห่อแล้วดูดอัดลง เหลือผู้ชนะรายเดียว
// (ต้นแบบท่าทาง: วิดีโอ "Compress" ของ Ben Gordon ที่ผู้ใช้ส่งมา — ทำเองด้วย CSS ไม่ได้ใช้ไฟล์ของเขา)
// ตัวเลขเป็นตัวอย่างประกอบภาพ ไม่ได้มาจากงานจริง · เป็นภาพตกแต่ง จึงซ่อนจากโปรแกรมอ่านหน้าจอ
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }
const ICONS = {
  box: <svg viewBox="0 0 24 24" {...S}><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></svg>,
  cart: <svg viewBox="0 0 24 24" {...S}><path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6" /><circle cx="9.5" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></svg>,
  store: <svg viewBox="0 0 24 24" {...S}><path d="M4 9.5V20h16V9.5" /><path d="M3 9.5 4.8 4h14.4L21 9.5a2.6 2.6 0 0 1-4.5 1.6 2.6 2.6 0 0 1-4.5 0 2.6 2.6 0 0 1-4.5 0A2.6 2.6 0 0 1 3 9.5z" /><path d="M9.5 20v-5h5v5" /></svg>,
  tag: <svg viewBox="0 0 24 24" {...S}><path d="M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.2 8.2a1.4 1.4 0 0 1 0 2l-6.8 6.8a1.4 1.4 0 0 1-2 0z" /><circle cx="8" cy="8" r="1.4" /></svg>,
  gavel: <svg viewBox="0 0 24 24" {...S}><path d="M3.5 20.5h9" /><path d="M13.8 3.2l7 7" /><path d="M9.6 7.4l7 7" /><path d="M8.1 5.1l3.1-1.9 5 5-1.9 3.1z" /><path d="M11.2 10.5L5 16.7" /></svg>,
}

const BIDS = [
  ['box', 'ผู้เสนอราคา A', '฿3,820,000', 'tl'],
  ['cart', 'ผู้เสนอราคา B', '฿3,700,000', 'tr'],
  ['store', 'ผู้เสนอราคา C', '฿3,950,000', 'bl'],
  ['tag', 'ผู้เสนอราคา D', '฿3,600,000', 'br'],
]

export default function BidPress() {
  return (
    <div className="bp" aria-hidden="true">
      {BIDS.map(([icon, who, price, pos]) => (
        <div key={pos} className={`bp-card ${pos}`}>
          <i className="bp-ic">{ICONS[icon]}</i>
          <span><small>{who}</small><b>{price}</b></span>
        </div>
      ))}
      <div className="bp-film" />
      <div className="bp-win">
        <i className="bp-ic win">{ICONS.gavel}</i>
        <span><small>ผู้ชนะ · ราคาต่ำสุด</small><b>฿3,600,000</b></span>
      </div>
    </div>
  )
}
