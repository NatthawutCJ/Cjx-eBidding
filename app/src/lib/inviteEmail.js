// อีเมลเชิญประมูล — ฉบับเดียวส่งถึงผู้ขายที่ได้รับเชิญทุกราย (ใส่ใน Bcc ไม่ให้เห็นกันเอง)
// ปุ่ม "ร่างอีเมลเชิญ" ในหน้ารายละเอียดประกาศสร้างไฟล์ .eml จากข้อมูลงานจริง
// เปิดใน Outlook จะเป็น "ร่าง" (X-Unsent) ตรวจแล้วกด Send ได้เลย
// ส่งในนาม noreply.snp@ ได้เพราะผู้ใช้ฝ่ายจัดซื้อมีสิทธิ์ Send As บนกลุ่มนั้นใน M365
// หน้าตาเดียวกับ app/scripts/send-test-email.mjs (ต้นแบบ) — แก้ที่นี่ถ้าจะเปลี่ยนอีเมลที่ใช้จริง
import { stamp, kb, ext, DOCS_GRACE_DAYS, SPEC_NOTE, extendNote, DAY, HOUR } from './format'

// "ปิดรับใน 3 วัน" อ่านง่ายกว่านาฬิกานับถอยหลังในอีเมล ซึ่งเปิดอ่านทีหลังได้
const roughLeft = ms => ms >= DAY ? `${Math.floor(ms / DAY)} วัน` : ms >= HOUR ? `${Math.floor(ms / HOUR)} ชม.` : 'ไม่ถึง 1 ชม.'

export const MAIL_FROM_NAME = 'ฝ่ายจัดซื้อกลาง CJx'
export const MAIL_FROM = 'noreply.snp@cjmart.co.th'
export const MAIL_TO = 'procurement@cjmart.co.th'     // ช่อง To — ผู้ขายอยู่ใน Bcc ทั้งหมด
export const MAIL_REPLY = 'procurement@cjmart.co.th'  // ผู้ขายกดตอบกลับแล้วถึงฝ่ายจัดซื้อ

const YEL = '#E9C84A', GRN = '#42904E', INK = '#141b2d', DIM = '#5b6478', LINE = '#e2e5ec'
const WASH = '#eef4ee', SOFT = '#f7f8fa'
const FONT = "-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans Thai',sans-serif"

const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

const chips = list => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
    ${list.map(([text, solid]) => `
    <td style="padding-right:6px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td bgcolor="${solid ? GRN : WASH}" style="border-radius:5px;padding:4px 9px;font-family:${FONT};
          font-size:11px;font-weight:700;color:${solid ? '#ffffff' : GRN};white-space:nowrap">${esc(text)}</td>
    </tr></table></td>`).join('')}
  </tr></table>`

const eyebrow = t => `<div style="font-family:${FONT};font-size:11px;font-weight:700;color:${DIM};
  letter-spacing:.06em;text-transform:uppercase;padding:22px 0 8px">${esc(t)}</div>`

const button = (label, href, kind = 'primary') => kind === 'primary' ? `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px">
    <tr><td align="center" bgcolor="${YEL}" style="border-radius:8px">
      <a href="${href}" style="display:block;padding:14px 20px;font-family:${FONT};font-size:15px;
         font-weight:700;color:${INK};text-decoration:none">${esc(label)}</a>
    </td></tr>
  </table>` : `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 4px">
    <tr><td align="center" bgcolor="#ffffff" style="border-radius:8px;border:1px solid ${LINE}">
      <a href="${href}" style="display:block;padding:12px 20px;font-family:${FONT};font-size:14px;
         font-weight:600;color:${DIM};text-decoration:none">${esc(label)}</a>
    </td></tr>
  </table>`

const rows = pairs => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
         style="border:1px solid ${LINE};border-radius:8px;background:#fcfcfd">
    <tr><td style="padding:6px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="kv">
      ${pairs.map(([k, v], i) => `
      <tr>
        <td class="k" style="padding:9px 0;font-family:${FONT};font-size:13px;color:${DIM};width:150px;
            vertical-align:top;${i ? `border-top:1px solid ${LINE}` : ''}">${esc(k)}</td>
        <td class="v" style="padding:9px 0;font-family:${FONT};font-size:14px;color:${INK};
            vertical-align:top;${i ? `border-top:1px solid ${LINE}` : ''}">${v}</td>
      </tr>`).join('')}
      </table>
    </td></tr>
  </table>`

const itemsTable = items => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
         style="border:1px solid ${LINE};border-radius:8px;border-collapse:separate">
    <tr>
      <td style="padding:9px 12px;background:${SOFT};font-family:${FONT};font-size:11px;font-weight:700;
          color:${DIM};letter-spacing:.04em;border-bottom:1px solid ${LINE}">รายการ</td>
      <td align="right" style="padding:9px 12px;background:${SOFT};font-family:${FONT};font-size:11px;
          font-weight:700;color:${DIM};letter-spacing:.04em;border-bottom:1px solid ${LINE};
          white-space:nowrap">จำนวน</td>
    </tr>
    ${items.map(([name, spec, qty], i) => `
    <tr>
      <td style="padding:10px 12px;font-family:${FONT};font-size:14px;color:${INK};
          ${i ? `border-top:1px solid ${LINE}` : ''}">
        ${esc(name)}${spec ? `<br><span style="font-size:12px;color:${DIM}">${esc(spec)}</span>` : ''}</td>
      <td align="right" style="padding:10px 12px;font-family:${FONT};font-size:14px;font-weight:600;
          color:${INK};white-space:nowrap;vertical-align:top;${i ? `border-top:1px solid ${LINE}` : ''}">
        ${esc(qty)}</td>
    </tr>`).join('')}
  </table>`

const fileList = files => files.map(([kind, name, size]) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
         style="margin-bottom:6px"><tr>
    <td width="46" style="padding:9px 0 9px 10px;vertical-align:middle">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td bgcolor="${SOFT}" style="border:1px solid ${LINE};border-radius:4px;padding:3px 6px;
            font-family:${FONT};font-size:10px;font-weight:700;color:${DIM}">${esc(kind)}</td>
      </tr></table></td>
    <td style="padding:9px 10px 9px 8px;font-family:${FONT};font-size:13px;color:${INK};vertical-align:middle">
      ${esc(name)} <span style="color:${DIM}">· ${esc(size)}</span></td>
  </tr></table>`).join('')

const checklist = list => list.map(t => `
  <div style="font-family:${FONT};font-size:14px;color:${INK};padding:5px 0 5px 18px;
       border-left:2px solid ${GRN}">${esc(t)}</div>`).join('')

const note = html => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px">
    <tr><td bgcolor="${SOFT}" style="border-left:3px solid ${GRN};border-radius:0 8px 8px 0;padding:12px 14px;
        font-family:${FONT};font-size:13px;color:${DIM};line-height:1.75">${html}</td></tr>
  </table>`

const shell = (app, preheader, inner) => `<!doctype html>
<html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no,email=no,address=no">
<style>
  @media only screen and (max-width:620px){
    .wrap{width:100%!important}
    .kv td{display:block!important;width:100%!important}
    .kv td.k{padding:10px 0 0!important;border:0!important}
    .kv td.v{padding:2px 0 10px!important}
  }
</style></head>
<body style="margin:0;padding:0;background:#f4f5f8">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f5f8">
 <tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="wrap"
         style="width:600px;max-width:100%;background:#ffffff;border:1px solid ${LINE};border-radius:12px">
   <tr><td style="padding:18px 28px;background:${YEL};border-bottom:3px solid ${GRN};border-radius:12px 12px 0 0">
     <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
       <td style="padding-right:12px;vertical-align:middle">
         <img src="${app}/cjx-logo.png" alt="CJx" height="36" style="display:block;height:36px;width:auto;border:0">
       </td>
       <td style="vertical-align:middle">
         <div style="font-family:${FONT};font-size:16px;font-weight:700;color:${INK}">ระบบประมูลจัดซื้อ CJx</div>
         <div style="font-family:${FONT};font-size:12px;color:#6b5d1f;padding-top:2px">Supplier e-Bidding Portal</div>
       </td>
     </tr></table>
   </td></tr>
   <tr><td style="padding:26px 28px 28px">${inner}</td></tr>
   <tr><td style="padding:16px 28px;border-top:1px solid ${LINE};background:#fafbfc;border-radius:0 0 12px 12px">
     <div style="font-family:${FONT};font-size:12px;color:${DIM};line-height:1.7">
       CJx <b>ไม่มีนโยบายเรียกเก็บค่าธรรมเนียม</b>ในการเข้าร่วมประมูล และ<b>ไม่เคยขอรหัสผ่าน</b>ของท่าน
       ทางอีเมลหรือโทรศัพท์ หากพบข้อความลักษณะดังกล่าว กรุณาแจ้ง ${MAIL_REPLY} ทันที<br><br>
       สอบถามการใช้งาน: ${MAIL_REPLY} · จ–ศ 08:30–17:30<br>
       มีข้อสงสัย กดตอบกลับอีเมลฉบับนี้ได้เลย จะถึงฝ่ายจัดซื้อโดยตรง
     </div>
   </td></tr>
  </table>
 </td></tr>
</table>
</body></html>`

const TYPE_TH = { open: 'เปิดราคา', sealed: 'ปิดราคา' }

// t = ผลจาก getTender() — ใช้ข้อมูลงานจริงทั้งหมด ไม่มีค่าตัวอย่าง
export function buildInvite(t, app = window.location.origin) {
  const type = TYPE_TH[t.type] || t.type
  const opensAt = t.opens_at ? stamp(t.opens_at) : null
  const closesAt = stamp(t.closes_at)
  const notOpenYet = t.opens_at && new Date(t.opens_at) > new Date()
  const left = new Date(t.closes_at) - Date.now()
  const timing = notOpenYet ? `เปิดรับ ${opensAt}` : left > 0 ? `ปิดรับใน ${roughLeft(left)}` : `ปิดรับ ${closesAt}`
  const items = (t.items || []).map(i => [i.name, i.spec || '', `${Number(i.qty).toLocaleString('th-TH')} ${i.unit || ''}`.trim()])
  const files = (t.files || []).map(f => [ext(f.file_name).toUpperCase(), f.file_name, kb(f.size_bytes)])
  const docs = (t.required_docs || []).map(d => d.label)

  const subject = `[เชิญประมูล] ${t.code} ${t.title} — ปิดรับ ${closesAt}`
  const html = shell(app, `ขอเชิญเสนอราคา ${t.code} ปิดรับ ${closesAt}`, `
    ${chips([[type, true], [timing, false]])}
    <div style="font-family:${FONT};font-size:12px;font-weight:700;color:${GRN};
        letter-spacing:.05em;padding:14px 0 2px">${esc(t.code)}</div>
    <div style="font-family:${FONT};font-size:21px;font-weight:700;color:${INK};padding-bottom:10px">
      ${esc(t.title)}</div>
    <div style="font-family:${FONT};font-size:14px;color:${INK};line-height:1.75">
      CJx ขอเชิญท่านเข้าร่วมเสนอราคาในงานจัดซื้อดังรายละเอียดด้านล่าง
      กรุณาเข้าระบบด้วยอีเมลที่ได้รับเชิญนี้ และยื่นใบเสนอราคาก่อนเวลาปิดรับ
    </div>
    ${eyebrow('เงื่อนไขการประมูล')}
    ${rows([
      ['รูปแบบ', t.type === 'open'
        ? `${esc(type)} — เห็นราคาของทุกรายแบบเรียลไทม์ (ไม่เห็นชื่อคู่แข่ง) ปรับราคาได้ไม่จำกัดจนหมดเวลา`
        : `${esc(type)} — ไม่มีผู้ใดเห็นราคาของกัน แต่ปรับราคาได้ไม่จำกัดจนหมดเวลา`],
      ['ช่วงเวลาประมูล', opensAt
        ? `${esc(opensAt)} — <b>${esc(closesAt)}</b> (ตามเวลาระบบ)`
        : `ปิดรับ <b>${esc(closesAt)}</b> (ตามเวลาระบบ)`],
      ['การต่อเวลา', extendNote(t.closes_at, t.extend_count)],
      ...(t.description ? [['รายละเอียด', esc(t.description).replace(/\n/g, '<br>')]] : []),
      ...(t.remark ? [['หมายเหตุจากผู้ซื้อ', esc(t.remark).replace(/\n/g, '<br>')]] : []),
    ])}
    ${eyebrow('รายการที่ต้องเสนอราคา')}
    ${itemsTable(items)}
    ${files.length ? `${eyebrow('เอกสารประกอบจากผู้ซื้อ')}
    ${fileList(files)}
    <div style="font-family:${FONT};font-size:12px;color:${DIM};padding-top:4px">
      ดาวน์โหลดได้ในระบบหลังเข้าสู่ระบบ — ไม่แนบไฟล์มากับอีเมลเพื่อความปลอดภัยของข้อมูล</div>` : ''}
    ${docs.length ? `${eyebrow(`เอกสารที่ต้องส่งภายใน ${DOCS_GRACE_DAYS} วันหลังปิดประมูล`)}
    ${checklist(docs)}` : ''}
    <div style="font-family:${FONT};font-size:13px;color:${DIM};padding-top:8px">${esc(SPEC_NOTE)}</div>
    <div style="padding-top:22px">
      ${button('เข้าดูประกาศและยื่นราคา', app)}${button('ขอสละสิทธิ์ในงานนี้', app, 'ghost')}
    </div>
    ${note(`<b style="color:${INK}">ช่วงประมูลยังไม่ต้องแนบเอกสาร</b> ให้เน้นเสนอราคาก่อน
      เมื่อปิดประมูลแล้วระบบจะเปิดให้ส่งเอกสารภายใน ${DOCS_GRACE_DAYS} วัน`)}`)
  return { subject, html }
}

// ---------- ไฟล์ .eml ----------
const b64 = str => {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
// หัวเรื่องภาษาไทยต้องเข้ารหัสแบบ RFC 2047 และตัดเป็นท่อนสั้น ๆ ไม่ให้บรรทัดยาวเกิน
const encWord = s => {
  const out = []
  let chunk = ''
  for (const ch of s) {
    if (new TextEncoder().encode(chunk + ch).length > 42) { out.push(chunk); chunk = '' }
    chunk += ch
  }
  if (chunk) out.push(chunk)
  return out.map(c => `=?UTF-8?B?${b64(c)}?=`).join('\r\n ')
}

export function buildEml({ subject, html }, bcc) {
  const body = b64(html).replace(/.{76}/g, '$&\r\n')
  return [
    `From: =?UTF-8?B?${b64(MAIL_FROM_NAME)}?= <${MAIL_FROM}>`,   // ชื่อผู้ส่งเป็นท่อนเดียว — ตัดกลางชื่อแล้วบางโปรแกรมแทรกช่องว่าง
    `To: ${MAIL_TO}`,
    `Bcc: ${bcc.join(', ')}`,
    `Reply-To: ${MAIL_REPLY}`,
    `Subject: ${encWord(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'X-Unsent: 1',          // Outlook เปิดเป็นร่างพร้อมกด Send
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    body,
    '',
  ].join('\r\n')
}

export function downloadEml(filename, eml) {
  const url = URL.createObjectURL(new Blob([eml], { type: 'message/rfc822' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
