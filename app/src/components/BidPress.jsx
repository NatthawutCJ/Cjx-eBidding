// ภาพเคลื่อนไหวในหน้าล็อกอิน: มาสคอตเสนอราคา 4 แบบถูกฟิล์มใสห่อแล้วดูดอัดลง
// เหลือมาสคอตผู้ชนะตัวเดียว ทุบค้อน 2 ที เหรียญเด้งออกมาทุกครั้งที่ค้อนโดนแท่น
// (ต้นแบบท่าทาง: วิดีโอ "Compress" ของ Ben Gordon ที่ผู้ใช้ส่งมา — ทำเองด้วย CSS ไม่ได้ใช้ไฟล์ของเขา)
// รูปมาสคอตมาจากไฟล์ที่ผู้ใช้ส่งมา ตัวที่ 5 แยกเป็นชั้น (แท่น / ตัว / แขน+ค้อน / เหรียญ) เพื่อให้ขยับได้
// ตัวเลขเป็นตัวอย่างประกอบภาพ ไม่ได้มาจากงานจริง · เป็นภาพตกแต่ง จึงซ่อนจากโปรแกรมอ่านหน้าจอ
import bid1 from '../assets/mascot/bid-1.webp'
import bid2 from '../assets/mascot/bid-2.webp'
import bid3 from '../assets/mascot/bid-3.webp'
import bid4 from '../assets/mascot/bid-4.webp'
import winGround from '../assets/mascot/win-ground.webp'
import winBody from '../assets/mascot/win-body.webp'
import winGavel from '../assets/mascot/win-gavel.webp'
import baht from '../assets/mascot/coin-baht.webp'
import usd from '../assets/mascot/coin-usd.webp'

const BIDS = [
  [bid1, 'ผู้เสนอราคา A', '฿3,820,000', 'tl'],
  [bid2, 'ผู้เสนอราคา B', '฿3,700,000', 'tr'],
  [bid3, 'ผู้เสนอราคา C', '฿3,950,000', 'bl'],
  [bid4, 'ผู้เสนอราคา D', '฿3,600,000', 'br'],
]

// [รูป, ระยะแนวนอน, ความสูงที่เด้งขึ้น, หมุน] เป็น % ของขนาดเหรียญ · ชุดแรกเด้งตอนทุบทีที่ 1 ชุดหลังทีที่ 2
const COINS = [
  [baht, -480, -590, -260, 1], [usd, 50, -600, 300, 1], [baht, 290, -420, 220, 1], [usd, 180, -540, -200, 1],
  [usd, -560, -580, -300, 2], [baht, -40, -600, 240, 2], [usd, 290, -450, 280, 2], [baht, 150, -560, -220, 2],
]

export default function BidPress() {
  return (
    <div className="bp" aria-hidden="true">
      {BIDS.map(([img, who, price, pos]) => (
        <div key={pos} className={`bp-card ${pos}`}>
          <img className="bp-mascot" src={img} alt="" />
          <span><small>{who}</small><b>{price}</b></span>
        </div>
      ))}
      <div className="bp-film" />
      <div className="bp-win">
        <div className="bp-hero">
          <img src={winGround} alt="" />
          <img className="bp-body" src={winBody} alt="" />
          <div className="bp-lean"><img className="bp-gavel" src={winGavel} alt="" /></div>
          <i className="bp-hit" />
          {COINS.map(([img, x, y, r, hit], i) => (
            <i key={i} className={`bp-coin h${hit}`} style={{ '--cx': `${x}%`, '--cy': `${y}%`, '--cr': `${r}deg` }}>
              <img src={img} alt="" />
            </i>
          ))}
        </div>
        <span className="bp-price"><small>ผู้ชนะ · ราคาต่ำสุด</small><b>฿3,600,000</b></span>
      </div>
    </div>
  )
}
