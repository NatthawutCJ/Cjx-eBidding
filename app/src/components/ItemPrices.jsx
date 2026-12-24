import { baht2, num, canSeePrices, statusOf, itemStanding } from '../lib/format'
import { ICON } from './bits'

// ผู้ขายดูว่าราคาที่ "ยื่นแล้ว" ของตัวเองต่ำสุดในรายการไหนบ้าง — บอกแค่ราคา ไม่บอกว่าเป็นของใคร
export default function ItemPrices({ t, profile }) {
  if (t.items.length < 2 || !canSeePrices(t) || !t.bids.length) return null
  const rows = t.items.map(it => {
    const { mine, rival } = itemStanding(t, profile.supplier_id, it.id)
    return { it, mine, rival, low: Math.min(...[mine, rival].filter(p => p > 0)), win: mine > 0 && (!rival || mine <= rival) }
  })
  const bidding = rows.some(r => r.mine > 0)
  const wins = rows.filter(r => r.win).length

  return (
    <div className="card">
      <header><h3>ราคาแยกรายการ</h3>
        {bidding && <span className={'chip ' + (wins ? 'live' : 'flat')}>คุณต่ำสุด {wins} จาก {rows.length} รายการ</span>}
      </header>
      <div className="tablewrap">
        <table style={{ minWidth: 0 }}>
          <thead><tr><th>รายการ</th><th className="r">ราคาที่คุณยื่น</th>
            <th className="r">{statusOf(t) === 'live' ? 'ต่ำสุดตอนนี้' : 'ราคาต่ำสุด'}</th></tr></thead>
          <tbody>
            {rows.map(({ it, mine, rival, low, win }) => (
              <tr key={it.id}>
                <td><b style={{ fontWeight: 600 }}>{it.name}</b><br />
                  <span className="dim">{num(it.qty)} {it.unit}</span>
                  {/* ผลอยู่ใต้ชื่อ ไม่แยกคอลัมน์ — จอมือถือจะได้ไม่ต้องเลื่อนไปดู */}
                  <span style={{ display: 'block', marginTop: '.25rem' }}>
                    {!mine ? <span className="chip flat">ยังไม่ได้ยื่น</span>
                      : win ? <span className="chip live">{ICON.check}{mine === rival ? 'ต่ำสุดเท่ากัน' : 'ต่ำสุด'}</span>
                      : <span className="chip warn">สูงกว่า {baht2(mine - rival)}</span>}
                  </span></td>
                <td className="r mono">{mine ? baht2(mine) : '—'}</td>
                <td className="r mono">{Number.isFinite(low) ? baht2(low) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="body"><p className="dim">
        ราคาต่อหน่วย ก่อน VAT · อันดับและค้อนตัดสินจาก<b>ราคารวมทุกรายการ</b> ไม่ได้ตัดสินแยกรายการ
      </p></div>
    </div>
  )
}
