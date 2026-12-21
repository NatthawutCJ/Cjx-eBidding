import { useState } from 'react'
import { signIn, requestPasswordReset } from '../lib/api'
import { GlassSlideToConfirm } from '@/components/liquid-glass/glass-slide-to-confirm'
import { GlassCard } from '@/components/liquid-glass/glass-card'
import BidPress from './BidPress.jsx'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [sent, setSent] = useState(false)

  async function onForgot() {
    if (!email.trim()) return setErr('กรอกอีเมลก่อน แล้วกดลืมรหัสผ่านอีกครั้ง')
    setErr(''); setBusy(true)
    try { await requestPasswordReset(email); setSent(true) }
    catch (e) { setErr('ส่งอีเมลไม่สำเร็จ: ' + e.message) }
    finally { setBusy(false) }
  }

  // ปุ่มสไลด์รอ promise นี้: สำเร็จ = ขึ้นเครื่องหมายถูก แล้วหน้าเปลี่ยนเอง · ไม่สำเร็จ = ปุ่มเด้งกลับ + ขึ้นข้อความผิดพลาด
  async function doSignIn() {
    const em = email.trim()
    if (!em || !password) {
      const m = 'กรอกอีเมลและรหัสผ่านก่อน แล้วเลื่อนอีกครั้ง'
      setErr(m); throw new Error(m)
    }
    setErr(''); setBusy(true)
    try { await signIn(em, password) }
    catch (e) { setErr(e.message); throw e }
    finally { setBusy(false) }
  }

  // กด Enter ในช่องรหัสผ่านยังเข้าสู่ระบบได้เหมือนเดิม (ไม่ต้องเลื่อน)
  function onSubmit(e) {
    e.preventDefault()
    doSignIn().catch(() => {})
  }

  return (
    <div className="login">
      <form className="loginpane" onSubmit={onSubmit}>
        <section className="login-hero">
          <div className="row" style={{ gap: '.6rem' }}>
            <img className="logo" src="/cjx-logo.png" alt="CJx" />
            <b style={{ fontFamily: 'var(--font-d)' }}>ระบบประมูลจัดซื้อ CJx</b>
          </div>
          <div className="hero-copy">
            <span className="pill">Supplier e-Bidding Portal</span>
            <h2>ยื่นราคา ติดตาม<br />และรู้ผล ในที่เดียว</h2>
            <p>ประกาศเชิญประมูล กระดานราคาสด และเอกสารของบริษัทคุณ รวมอยู่ที่นี่</p>
          </div>
          <BidPress />
          {/* การ์ดแก้วใสของชุด Liquid Glass — หักเหแสงขาว-เทาของแผงด้านหลัง */}
          <div className="hero-tiles">
            <GlassCard tint={0.15} blur={1} className="hero-tile rounded-2xl"><b>24 ชม.</b><span>ยื่นและปรับราคาได้จนปิดรับ</span></GlassCard>
            <GlassCard tint={0.15} blur={1} className="hero-tile rounded-2xl"><b>สด</b><span>กระดานราคาอัปเดตทันที</span></GlassCard>
          </div>
        </section>

        <section className="login-form">
          <div>
            <h1>เข้าสู่ระบบ</h1>
            <p className="dim sub">ใช้อีเมลที่ได้รับคำเชิญจากฝ่ายจัดซื้อ หนึ่งบัญชีต่อหนึ่งบริษัท</p>
          </div>

          <label className="f">
            <span>อีเมล</span>
            <input type="email" autoComplete="username" required value={email}
                   onChange={e => setEmail(e.target.value)} placeholder="you@company.co.th" />
          </label>
          <label className="f">
            <span>รหัสผ่าน</span>
            <input type="password" autoComplete="current-password" required value={password}
                   onChange={e => setPassword(e.target.value)} />
          </label>

          {err && <div className="rule" style={{ borderLeftColor: 'var(--crit)', background: 'var(--crit-wash)' }}>
            <b>เข้าสู่ระบบไม่สำเร็จ</b><br />{err}
          </div>}

          {sent && <div className="rule" style={{ borderLeftColor: 'var(--good)', background: 'var(--good-wash)' }}>
            <b>ส่งลิงก์ตั้งรหัสผ่านใหม่แล้ว</b><br />ตรวจอีเมล {email} แล้วกดลิงก์ในนั้น (ตรวจกล่อง junk ด้วย)
          </div>}

          <GlassSlideToConfirm size="md" className="w-full" onConfirm={doSignIn}
                               pendingLabel="กำลังเข้าสู่ระบบ" successLabel="เข้าสู่ระบบแล้ว" errorLabel="เข้าไม่ได้ ลองใหม่"
                               fillClassName="bg-[var(--primary)] text-[var(--on-primary)]">
            เลื่อนเพื่อเข้าสู่ระบบ
          </GlassSlideToConfirm>
          {/* ปุ่ม submit ที่มองไม่เห็น ให้ Enter ในช่องกรอกส่งฟอร์มได้ (ฟอร์มที่ไม่มีปุ่ม submit จะไม่ส่งเมื่อกด Enter) */}
          <button type="submit" className="sr" tabIndex={-1} aria-hidden="true">เข้าสู่ระบบ</button>
          <button className="btn block" type="button" onClick={onForgot} disabled={busy}>ลืมรหัสผ่าน</button>
          <p className="dim" style={{ textAlign: 'center' }}>
            ยังไม่ได้รับบัญชี ติดต่อฝ่ายจัดซื้อ procurement@cjmart.co.th
          </p>
        </section>
      </form>
    </div>
  )
}
