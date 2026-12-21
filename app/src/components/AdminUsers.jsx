import { useEffect, useState } from 'react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { adminListUsers, adminSetSupplierPassword, adminSetMustChange,
         adminPendingAccounts, adminLinkUser, adminUnlinkUser, addSupplier, listSuppliers } from '../lib/api'
import { stamp } from '../lib/format'
import { ICON, toast } from './bits'

// รหัสชั่วคราวที่อ่านออกทางโทรศัพท์ได้ ไม่มีตัวที่สับสน (0 O 1 l I)
function tempPassword() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ', a = 'abcdefghijkmnpqrstuvwxyz', d = '23456789'
  const pick = s => s[Math.floor(Math.random() * s.length)]
  const body = Array.from({ length: 6 }, () => pick(a + A)).join('')
  return `CJx-${body}-${pick(d)}${pick(d)}${pick(d)}`
}

export default function AdminUsers({ profile }) {
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState('')
  const [issued, setIssued] = useState(null)   // { email, password }
  const [pending, setPending] = useState([])   // บัญชีที่ยังไม่ได้ผูก
  const [sqlErr, setSqlErr] = useState('')     // ยังไม่ได้รัน 11_link_users.sql
  const [suppliers, setSuppliers] = useState([])
  const [link, setLink] = useState({})         // { [email]: { supplierId, fullName } }
  const [newSup, setNewSup] = useState({ code: '', name: '', taxId: '' })

  const isBuyerRole = acc => (link[acc.email]?.role || 'supplier') === 'buyer'

  const load = () => {
    adminListUsers().then(setRows)
      .catch(e => { setRows([]); toast('โหลดรายชื่อผู้ใช้ไม่ได้', e.message, 'crit') })
    adminPendingAccounts()
      .then(d => { setPending(d); setSqlErr('') })
      .catch(e => { setPending([]); setSqlErr(e.message || 'เรียกฟังก์ชันไม่สำเร็จ') })
    listSuppliers().then(setSuppliers).catch(() => {})
  }
  useEffect(() => { load() }, [])

  async function doLink(acc) {
    const cfg = link[acc.email] || {}
    const role = cfg.role || 'supplier'
    if (role === 'supplier' && !cfg.supplierId) {
      return toast('เลือกบริษัทก่อน', 'บัญชีผู้ขายต้องผูกกับบริษัท', 'crit')
    }
    setBusy(acc.id)
    try {
      await adminLinkUser({
        email: acc.email,
        fullName: cfg.fullName || '',
        role,
        // ฝ่ายจัดซื้อไม่สังกัดบริษัทผู้ขาย ฐานข้อมูลจะปฏิเสธถ้าส่งมาด้วย
        supplierId: role === 'buyer' ? null : cfg.supplierId,
        position: cfg.position?.trim() || (role === 'buyer' ? 'ฝ่ายจัดซื้อ' : 'ผู้ติดต่อ'),
      })
      toast(role === 'buyer' ? 'เพิ่มสิทธิฝ่ายจัดซื้อแล้ว' : 'ผูกบัญชีแล้ว',
            role === 'buyer' ? `${acc.email} ดูแลระบบได้เต็มสิทธิ` : `${acc.email} เข้าใช้งานได้ทันที`, 'good')
      load()
    } catch (e) { toast('ผูกบัญชีไม่สำเร็จ', e.message, 'crit') }
    finally { setBusy('') }
  }

  async function createSupplier(e) {
    e.preventDefault()
    setBusy('newsup')
    try {
      const s = await addSupplier(newSup)
      toast('เพิ่มบริษัทแล้ว', `${s.code} · ${s.name}`, 'good')
      setNewSup({ code: '', name: '', taxId: '' })
      load()
    } catch (err) { toast('เพิ่มบริษัทไม่สำเร็จ', err.message, 'crit') }
    finally { setBusy('') }
  }

  async function reset(u) {
    const pw = tempPassword()
    setBusy(u.id)
    try {
      await adminSetSupplierPassword(u.id, pw)
      setIssued({ email: u.email, org: u.org, password: pw })
      toast('ตั้งรหัสชั่วคราวแล้ว', u.org, 'good')
      load()
    } catch (e) { toast('ตั้งรหัสไม่สำเร็จ', e.message, 'crit') }
    finally { setBusy('') }
  }

  async function toggleForce(u) {
    setBusy(u.id)
    try {
      await adminSetMustChange(u.id, !u.must_change_password)
      load()
    } catch (e) { toast('แก้สถานะไม่สำเร็จ', e.message, 'crit') }
    finally { setBusy('') }
  }

  const copy = async text => {
    try { await navigator.clipboard.writeText(text); toast('คัดลอกแล้ว', 'นำไปส่งทาง LINE หรือโทรบอกได้เลย', 'good') }
    catch { toast('คัดลอกไม่ได้', 'ให้เลือกข้อความแล้วกด ⌘C', 'warn') }
  }

  return (
    <div className="page">
      <div className="pagehead">
        <div className="grow stack" style={{ gap: '.2rem' }}>
          <span className="eyebrow">จัดการผู้ใช้</span>
          <h1>ผู้ใช้และผู้ขาย</h1>
          <p className="muted">ตั้งรหัสชั่วคราวให้ผู้ขายได้จากที่นี่ ไม่ต้องพึ่งอีเมล — เจ้าของบัญชีจะถูกบังคับเปลี่ยนรหัสเองตอนเข้าครั้งถัดไป</p>
        </div>
      </div>

      {issued && (
        <div className="card pad stack" style={{ borderColor: 'var(--warn)' }}>
          <div className="spread">
            <span className="eyebrow">รหัสชั่วคราวของ {issued.org}</span>
            <button className="btn ghost sm" onClick={() => setIssued(null)}>ปิด</button>
          </div>
          <div className="row" style={{ gap: '.6rem' }}>
            <b className="num" style={{ fontSize: '1.35rem', letterSpacing: '.02em' }}>{issued.password}</b>
            <button className="btn sm" onClick={() => copy(issued.password)}>คัดลอก</button>
          </div>
          <div className="rule" style={{ borderLeftColor: 'var(--warn)', background: 'var(--warn-wash)' }}>
            <b>ส่งทาง LINE หรือโทรบอก อย่าส่งทางอีเมลฉบับเดียวกับลิงก์เข้าระบบ</b><br />
            หน้านี้จะไม่แสดงรหัสนี้อีกหลังปิด (ระบบเก็บเฉพาะค่าที่เข้ารหัสไว้) ถ้าลืมให้กดตั้งใหม่
          </div>
        </div>
      )}

      {/* ---------- บัญชีที่สร้างแล้วแต่ยังไม่ได้ผูกบริษัท ---------- */}
      <div className="card">
        <header><h3>บัญชีที่ยังไม่ได้ผูก</h3>
          <span className={'chip ' + (sqlErr ? 'crit' : pending.length ? 'warn' : 'flat')}>
            {sqlErr ? 'ยังไม่ได้ติดตั้ง' : pending.length}</span></header>
        <div className="body stack">
          {sqlErr
            ? <div className="rule" style={{ borderLeftColor: 'var(--crit)', background: 'var(--crit-wash)' }}>
                <b>ยังไม่ได้ติดตั้งฟังก์ชันผูกบัญชีในฐานข้อมูล</b><br />
                เปิด Supabase → SQL Editor → วางไฟล์ <code>11_link_users.sql</code> แล้วกด Run
                จากนั้นรีเฟรชหน้านี้ บัญชีที่สร้างใหม่จะมาโผล่ที่นี่<br />
                <span className="dim">ข้อความจากฐานข้อมูล: {sqlErr}</span>
              </div>
            : pending.length === 0
              ? <p className="dim">ไม่มีบัญชีค้างอยู่ — บัญชีที่สร้างใหม่ใน Supabase จะมาโผล่ที่นี่ให้กดผูกบริษัท</p>
              : <div className="rule">บัญชีเหล่านี้เข้าสู่ระบบได้แล้ว แต่ยังไม่เห็นงานประมูลจนกว่าจะผูกกับบริษัท</div>}
          {pending.map(acc => (
            <div className="card pad stack" key={acc.id} style={{ gap: '.5rem', background: 'var(--surface-2)' }}>
              <div className="spread"><b style={{ fontSize: '.92rem' }}>{acc.email}</b>
                <span className="dim">สร้าง {stamp(acc.created_at)}</span></div>
              <div className="grid g2" style={{ gap: '.5rem' }}>
                <label className="f"><span>ประเภทบัญชี</span>
                  <select value={link[acc.email]?.role || 'supplier'}
                          onChange={e => setLink({ ...link, [acc.email]: { ...link[acc.email], role: e.target.value } })}>
                    <option value="supplier">ซัพพลายเออร์ (ยื่นราคา)</option>
                    <option value="buyer">ฝ่ายจัดซื้อ (ดูแลระบบ)</option>
                  </select></label>
                <label className="f"><span>{isBuyerRole(acc) ? 'ชื่อ-นามสกุล' : 'ชื่อผู้ติดต่อ'}</span>
                  <input type="text" placeholder={acc.email.split('@')[0]}
                         value={link[acc.email]?.fullName || ''}
                         onChange={e => setLink({ ...link, [acc.email]: { ...link[acc.email], fullName: e.target.value } })} /></label>
                {isBuyerRole(acc)
                  ? <label className="f"><span>ตำแหน่ง</span>
                      <input type="text" placeholder="เช่น จัดซื้อกลาง / ผู้ดูแลระบบ"
                             value={link[acc.email]?.position || ''}
                             onChange={e => setLink({ ...link, [acc.email]: { ...link[acc.email], position: e.target.value } })} /></label>
                  : <label className="f"><span>บริษัทผู้ขาย</span>
                      <select value={link[acc.email]?.supplierId || ''}
                              onChange={e => setLink({ ...link, [acc.email]: { ...link[acc.email], supplierId: e.target.value } })}>
                        <option value="">— เลือกบริษัท —</option>
                        {suppliers.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                      </select></label>}
              </div>
              {isBuyerRole(acc) && (
                <div className="rule" style={{ borderLeftColor: 'var(--warn)', background: 'var(--warn-wash)' }}>
                  <b>สิทธิเต็ม</b> — สร้างและยกเลิกประกาศ เปิดซอง อนุมัติผู้ชนะ เห็นงบประมาณและราคาคาดหวังทุกงาน
                  ตั้งรหัสผ่านผู้ขาย และผูกบัญชีใหม่ได้ ให้เฉพาะคนในทีมจัดซื้อเท่านั้น
                </div>
              )}
              <GlassButton size="sm" material="tinted" className="bg-[var(--primary)] text-[var(--on-primary)]" disabled={busy === acc.id} onClick={() => doLink(acc)}>
                {busy === acc.id ? 'กำลังผูก…'
                  : isBuyerRole(acc) ? 'ให้สิทธิฝ่ายจัดซื้อ' : 'ผูกบัญชีกับบริษัท'}
              </GlassButton>
            </div>
          ))}
        </div>
      </div>

      {/* ---------- เพิ่มบริษัทผู้ขาย ---------- */}
      <form className="card" onSubmit={createSupplier}>
        <header><h3>เพิ่มบริษัทผู้ขาย</h3><span className="chip flat">{suppliers.length} บริษัท</span></header>
        <div className="body stack">
          <div className="grid g2" style={{ gap: '.5rem' }}>
            <label className="f"><span>รหัสผู้ขาย</span>
              <input type="text" required placeholder="V-1004" value={newSup.code}
                     onChange={e => setNewSup({ ...newSup, code: e.target.value })} /></label>
            <label className="f"><span>ชื่อบริษัท</span>
              <input type="text" required placeholder="บจก. ตัวอย่าง" value={newSup.name}
                     onChange={e => setNewSup({ ...newSup, name: e.target.value })} /></label>
          </div>
          <label className="f"><span>เลขผู้เสียภาษี (ไม่บังคับ)</span>
            <input type="text" value={newSup.taxId}
                   onChange={e => setNewSup({ ...newSup, taxId: e.target.value })} /></label>
        </div>
        <footer style={{ padding: '.75rem 1rem', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end' }}>
          <GlassButton size="md" material="tinted" className="bg-[var(--primary)] text-[var(--on-primary)]" type="submit" disabled={busy === 'newsup'}>
            {busy === 'newsup' ? 'กำลังบันทึก…' : 'เพิ่มบริษัท'}</GlassButton>
        </footer>
      </form>

      <div className="card">
        <header><h3>บัญชีทั้งหมด</h3>
          {rows && <span className="chip flat">{rows.length} บัญชี</span>}</header>
        <div className="tlist">
          {rows === null && <div style={{ padding: '1rem' }} className="dim">กำลังโหลด…</div>}
          {rows?.length === 0 && <div style={{ padding: '1rem' }} className="dim">ยังไม่มีบัญชี</div>}
          {rows?.map(u => (
            <div className="titem" key={u.id} style={{ cursor: 'default' }}>
              <span className={'stripe ' + (u.role === 'buyer' ? 'awarded' : u.must_change_password ? 'soon' : 'live')} />
              <span className="t">
                <span className="row" style={{ gap: '.4rem' }}>
                  <span className={'chip ' + (u.role === 'buyer' ? 'open' : 'flat')}>
                    {u.role === 'buyer' ? 'ฝ่ายจัดซื้อ' : 'ซัพพลายเออร์'}</span>
                  {u.must_change_password
                    ? <span className="chip warn">{ICON.lock}ต้องเปลี่ยนรหัส</span>
                    : <span className="chip live">{ICON.check}ตั้งรหัสเองแล้ว</span>}
                </span>
                <b>{u.org}</b>
                <span className="dim">{u.full_name} · {u.email}
                  {u.last_sign_in_at && ` · เข้าล่าสุด ${stamp(u.last_sign_in_at)}`}</span>
              </span>
              <span className="r" style={{ alignItems: 'flex-end', gap: '.35rem' }}>
                {u.role === 'supplier' ? (
                  <>
                    <button className="btn sm primary" disabled={busy === u.id} onClick={() => reset(u)}>
                      {busy === u.id ? 'กำลังตั้ง…' : 'ตั้งรหัสใหม่'}
                    </button>
                    <button className="btn ghost sm" disabled={busy === u.id} onClick={() => toggleForce(u)}>
                      {u.must_change_password ? 'ยกเลิกการบังคับ' : 'บังคับเปลี่ยนรหัส'}
                    </button>
                    <button className="btn ghost sm danger" disabled={busy === u.id} onClick={async () => {
                      if (!window.confirm(`ถอนการผูกบัญชี ${u.email}?\n\nบัญชียังอยู่ แต่จะเข้าใช้งานไม่ได้จนผูกใหม่`)) return
                      setBusy(u.id)
                      try { await adminUnlinkUser(u.id); toast('ถอนการผูกแล้ว', u.email, 'good'); load() }
                      catch (e) { toast('ถอนการผูกไม่สำเร็จ', e.message, 'crit') }
                      finally { setBusy('') }
                    }}>ถอนการผูก</button>
                  </>
                ) : u.id === profile?.id ? (
                  <span className="dim">บัญชีของคุณ — ตั้งรหัสได้ที่ปุ่ม “เปลี่ยนรหัสผ่าน” มุมซ้ายล่าง</span>
                ) : (
                  <>
                    <span className="dim">ฝ่ายจัดซื้อ — ลืมรหัสให้ใช้ไฟล์ 06_reset_password.sql</span>
                    <button className="btn ghost sm danger" disabled={busy === u.id} onClick={async () => {
                      if (!window.confirm(`ถอนสิทธิฝ่ายจัดซื้อของ ${u.email}?\n\nบัญชียังอยู่ แต่จะเข้าใช้งานไม่ได้จนผูกใหม่`)) return
                      setBusy(u.id)
                      try { await adminUnlinkUser(u.id); toast('ถอนสิทธิแล้ว', u.email, 'good'); load() }
                      catch (e) { toast('ถอนสิทธิไม่สำเร็จ', e.message, 'crit') }
                      finally { setBusy('') }
                    }}>ถอนสิทธิ</button>
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="card pad stack">
        <span className="eyebrow">ทำอย่างอื่นที่ Supabase Dashboard</span>
        <ul style={{ margin: 0, paddingLeft: '1.2rem', color: 'var(--ink-2)', fontSize: '.9rem', display: 'flex', flexDirection: 'column', gap: '.3rem' }}>
          <li><b>เพิ่มผู้ใช้ใหม่</b> — Authentication → Users → Add user (ใส่อีเมล + รหัส + ติ๊ก Auto Confirm)
            แล้วกลับมาที่การ์ด “บัญชีที่ยังไม่ได้ผูก” ด้านบน เลือกประเภทบัญชีเป็น
            <b> ซัพพลายเออร์</b> หรือ <b>ฝ่ายจัดซื้อ</b> แล้วกดผูก — ไม่ต้องแตะ SQL</li>
          <li><b>ตั้งรหัสบัญชีฝ่ายจัดซื้อ</b> — ใช้ไฟล์ <code>06_reset_password.sql</code> (ป้องกันไม่ให้ผู้ดูแลตั้งรหัสให้กันเอง)</li>
        </ul>
      </div>
    </div>
  )
}
