import { useState } from 'react'
import { signIn, requestPasswordReset } from '../lib/api'
import { GlassButton } from '@/components/liquid-glass/glass-button'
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

  async function onSubmit(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try { await signIn(email.trim(), password) }
    catch (e) { setErr(e.message) }
    finally { setBusy(false) }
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

          <GlassButton type="submit" size="md" material="tinted" className="bg-[var(--primary)] text-[var(--on-primary)] w-full" disabled={busy}>
            {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
          </GlassButton>
          <button className="btn block" type="button" onClick={onForgot} disabled={busy}>ลืมรหัสผ่าน</button>
          <p className="dim" style={{ textAlign: 'center' }}>
            ยังไม่ได้รับบัญชี ติดต่อฝ่ายจัดซื้อ procurement@cjmart.co.th
          </p>
        </section>
      </form>
    </div>
  )
}
