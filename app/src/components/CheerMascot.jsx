// น้องเชียร์ในเมนูข้าง (หลังล็อกอิน): กระโดดเชียร์ สั่นพู่ เตะขา ตะโกนโทรโข่ง มีโน้ตเพลงกับกระดาษสีลอย
// รูปมาจากไฟล์ที่ผู้ใช้ส่งมา ตัดพื้นหลังออกแล้วแยกเป็นชั้น (แขน+พู่ / ตัว / ขาที่เตะ / ของรอบตัว)
// ทุกชั้นเป็นผืนขนาดเดียวกัน (470×494) จึงวางซ้อนกันได้ตรงโดยไม่ต้องกำหนดตำแหน่ง
// เป็นภาพตกแต่ง จึงซ่อนจากโปรแกรมอ่านหน้าจอ · จอเตี้ยจนที่ไม่พอ น้องจะซ่อนเอง (ดู .cheer ใน styles.css)
import body from '../assets/mascot/cheer-body.webp'
import arm from '../assets/mascot/cheer-arm.webp'
import leg from '../assets/mascot/cheer-leg.webp'
import note1 from '../assets/mascot/cheer-note1.webp'
import note2 from '../assets/mascot/cheer-note2.webp'
import note3 from '../assets/mascot/cheer-note3.webp'
import star from '../assets/mascot/cheer-star.webp'
import sound from '../assets/mascot/cheer-sound.webp'

// กระดาษสีที่ปลิวออกจากพู่: [สี, ระยะแนวนอน, ความสูงที่พุ่งขึ้น, หมุน]
const BITS = [
  ['#5aa9d6', -26, -46, -300], ['#e8607f', -8, -62, 260], ['#f6c445', 14, -58, -220],
  ['#5fb760', 34, -44, 320], ['#f08a4b', 52, -30, -260], ['#e8607f', -38, -26, 200],
]

export default function CheerMascot() {
  return (
    <div className="cheer" aria-hidden="true">
      <div className="ch-stage">
        <span className="ch-shadow" />
        <div className="ch-hop">
          <img className="ch-arm" src={arm} alt="" draggable="false" />
          <img src={body} alt="" draggable="false" />
          <img className="ch-leg" src={leg} alt="" draggable="false" />
          <img className="ch-sound" src={sound} alt="" draggable="false" />
        </div>
        <img className="ch-note n1" src={note1} alt="" draggable="false" />
        <img className="ch-note n2" src={note2} alt="" draggable="false" />
        <img className="ch-note n3" src={note3} alt="" draggable="false" />
        <img className="ch-star" src={star} alt="" draggable="false" />
        {BITS.map(([c, x, y, r], i) => (
          <i key={i} className="ch-bit" style={{ '--x': `${x}px`, '--y': `${y}px`, '--r': `${r}deg`, background: c }} />
        ))}
      </div>
    </div>
  )
}
