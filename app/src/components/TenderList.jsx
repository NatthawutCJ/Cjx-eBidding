import { baht, num, stamp, statusOf, closingSoon, statusLabel } from '../lib/format'
import { ICON, TypeChip, StatusChip, HammerChip, Countdown, toast } from './bits'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { downloadCSV, tenderListRows } from '../lib/csv'

export function TenderRow({ t, profile, onOpen }) {
  const st = statusOf(t)
  const stripe = st === 'awarded' ? 'awarded' : st === 'closed' ? 'closed' : closingSoon(t) ? 'soon' : 'live'
  const mineBid = profile.role === 'supplier' && t.my_bid
  const ham = t.hammer_supplier_id
  const showHammer = profile.role === 'buyer' ? !!ham : ham === profile.supplier_id
  return (
    <button className="titem" onClick={() => onOpen(t.id)}>
      <span className={'stripe ' + stripe} />
      <span className="t">
        <span className="row" style={{ gap: '.4rem' }}>
          <TypeChip t={t} /><StatusChip t={t} />
          {mineBid && <span className="chip flat">{ICON.check}ยื่นราคาแล้ว</span>}
          {showHammer && <HammerChip mine={profile.role !== 'buyer'} />}
        </span>
        <b>{t.title}</b>
        <span className="dim num">
          {t.code}{t.budget != null && ' · งบ ' + baht(t.budget)} · {t.items.length} รายการ · {t.bid_count} ใบเสนอราคา
        </span>
      </span>
      <span className="r">
        <Countdown t={t} />
        <span className="dim">
          {statusOf(t) === 'scheduled'
            ? `เปิดรับ ${stamp(t.opens_at)}`
            : `ปิดรับ ${stamp(t.closes_at)}`}
        </span>
      </span>
    </button>
  )
}

export default function TenderList({ tenders, profile, onOpen, onCreate }) {
  const live = tenders.filter(t => statusOf(t) === 'live')
  // งานที่ตั้งเวลาเปิดไว้ล่วงหน้า ต้องแยกออกมา ไม่ใช่ไปกองรวมกับงานที่ปิดไปแล้ว
  const soon = tenders.filter(t => statusOf(t) === 'scheduled')
  const past = tenders.filter(t => !['live', 'scheduled'].includes(statusOf(t)))
  const isBuyer = profile.role === 'buyer'
  return (
    <div className="page">
      <div className="pagehead">
        <div className="grow stack" style={{ gap: '.2rem' }}>
          <span className="eyebrow">ประกาศเชิญประมูล</span>
          <h1>{isBuyer ? 'ประกาศทั้งหมด' : 'งานที่คุณถูกเชิญ'}</h1>
          <p className="muted">
            {live.length} รายการกำลังเปิดรับราคา
            {soon.length > 0 && ` · อีก ${soon.length} รายการรอถึงเวลาเปิด`}
            {!isBuyer && ' — ยื่นราคาก่อนหมดเวลาเพื่อเข้าร่วมพิจารณา'}
          </p>
        </div>
        <div className="row" style={{ gap: '.5rem' }}>
          {tenders.length > 0 && (
            <button className="btn" onClick={() => {
              downloadCSV('รายการประมูลทั้งหมด', tenderListRows(tenders, statusLabel))
              toast('ดาวน์โหลดแล้ว', `รายการประมูลทั้งหมด.csv — ${tenders.length} รายการ`, 'good')
            }}>ดาวน์โหลด CSV</button>
          )}
          {isBuyer && <GlassButton size="md" material="tinted" className="bg-[var(--primary)] text-[var(--on-primary)]" icon={ICON.plus} iconPosition="start" onClick={onCreate}>สร้างประกาศ</GlassButton>}
        </div>
      </div>

      <div className="card">
        <header><h3>กำลังเปิดรับราคา</h3><span className="chip live"><i className="dot pulse" />{live.length}</span></header>
        <div className="tlist">
          {live.length ? live.map(t => <TenderRow key={t.id} t={t} profile={profile} onOpen={onOpen} />)
            : <div style={{ padding: '1rem' }} className="dim">ยังไม่มีงานที่เปิดรับราคา</div>}
        </div>
      </div>

      {soon.length > 0 && (
        <div className="card">
          <header><h3>ยังไม่เปิดรับราคา</h3><span className="chip warn">{soon.length}</span></header>
          <div className="tlist">
            {soon.map(t => <TenderRow key={t.id} t={t} profile={profile} onOpen={onOpen} />)}
          </div>
          <footer style={{ padding: '.7rem 1rem', borderTop: '1px solid var(--line)' }}>
            <span className="dim">
              {isBuyer ? 'ผู้ขายที่ถูกเชิญเห็นประกาศและดาวน์โหลดเอกสารได้แล้ว แต่ยื่นราคาไม่ได้จนถึงเวลาเปิด'
                       : 'ดูรายละเอียดและดาวน์โหลดเอกสารได้เลย ระบบจะเปิดให้ยื่นราคาเมื่อถึงเวลา'}
            </span>
          </footer>
        </div>
      )}

      <div className="card">
        <header><h3>ปิดรับ / ประกาศผล</h3><span className="chip flat">{past.length}</span></header>
        <div className="tlist">
          {past.length ? past.map(t => <TenderRow key={t.id} t={t} profile={profile} onOpen={onOpen} />)
            : <div style={{ padding: '1rem' }} className="dim">—</div>}
        </div>
      </div>
    </div>
  )
}
