#!/usr/bin/env node
// ---------------------------------------------------------------------------
// ส่งอีเมลตัวอย่างผ่าน Resend (ต้นแบบ)
//
//   ดูหน้าตาในเบราว์เซอร์:     node scripts/send-test-email.mjs welcome --dry-run
//   เปิดในโปรแกรมอีเมลจริง:    node scripts/send-test-email.mjs welcome --eml
//                              (ได้ไฟล์ .eml ที่มีหัวจดหมายเป็น noreply.snp@cjmart.co.th จริง
//                               เปิดด้วย Mail/Outlook ได้เลย ไม่ต้องมีคีย์ ไม่ต้องมี DNS)
//   ส่งจริง:                  RESEND_API_KEY=<คีย์ของคุณ> node scripts/send-test-email.mjs welcome you@cjmart.co.th
//
// แม่แบบใช้ <table> กับ inline CSS ล้วน ไม่ใช้ flex/grid เพราะ Outlook บนเดสก์ท็อป
// เรนเดอร์ด้วยเอนจินของ Word ซึ่งไม่รู้จัก layout สมัยใหม่
//
//   ส่งออกจริงตอน DNS ยังไม่พร้อม (Brevo ยืนยันรายที่อยู่ด้วย OTP):
//     MAIL_PROVIDER=brevo BREVO_API_KEY=xkeysib-... \
//     MAIL_FROM="ฝ่ายจัดซื้อกลาง CJx <noreply.snp@cjmart.co.th>" \
//     node scripts/send-test-email.mjs invite supplier@example.com
//
// ที่อยู่ผู้ส่ง:
//   Resend ก่อนยืนยันโดเมน — onboarding@resend.dev (ส่งได้เฉพาะอีเมลเจ้าของบัญชี)
//   Brevo หลังยืนยัน OTP   — ส่งจาก noreply.snp@cjmart.co.th ได้เลย แต่ DMARC ไม่ aligned
//   Resend หลังยืนยันโดเมน — ทางที่ควรใช้จริง ผ่าน DMARC ครบ
// ---------------------------------------------------------------------------

import { writeFileSync, readFileSync } from 'node:fs'

// รองรับ 2 ผู้ให้บริการ เพราะเงื่อนไข "ส่งจากที่อยู่ของบริษัท" ต่างกัน
//   resend (ค่าเริ่มต้น) — ต้องยืนยัน "โดเมน" ด้วย DNS ก่อน จึงส่งจาก @cjmart.co.th ได้
//   brevo               — ยืนยันแค่ "ที่อยู่อีเมลรายตัว" ด้วยรหัส OTP ที่ส่งไปที่อยู่นั้น
//                         ใช้ส่งออกจริงได้เลยแม้ DNS ยังไม่พร้อม แต่ DMARC ไม่ aligned
//                         (DKIM เป็นของ Brevo) โดเมนเราตั้ง p=quarantine ไว้ อีเมลจึงมีสิทธิ์เข้า junk
const PROVIDER = (process.env.MAIL_PROVIDER || 'resend').toLowerCase()
const FROM  = process.env.MAIL_FROM || 'CJx e-Bidding (ทดสอบ) <onboarding@resend.dev>'
const APP   = process.env.APP_URL   || 'https://cjx-ebidding.pages.dev'
const REPLY = process.env.MAIL_REPLY_TO || 'procurement@cjmart.co.th'

// ---------- ข้อมูลตัวอย่าง แก้ตรงนี้เพื่อลองเนื้อหาอื่น ----------
const SAMPLE = {
  contact: 'Chatnapa',
  company: 'Buum Company',
  vendorCode: 'V-1001',
  loginEmail: 'chatnapa.ton@cjmart.co.th',
  buyer: 'Natthawut · ฝ่ายจัดซื้อกลาง',
  rfq: 'RFQ_2026_08_022',
  title: 'กล่องกระดาษลูกฟูก 3 ชั้น — ล็อต ต.ค. 69',
  type: 'ปิดราคา',
  opensAt: '19 Aug 26 09:00',
  closesAt: '22 Aug 26 16:00',
  closesIn: 'ปิดรับใน 3 วัน',
  unsealAt: '22 Aug 26 16:30',
  validity: 'ไม่น้อยกว่า 30 วัน',
  delivery: 'ศูนย์กระจายสินค้าบางบัวทอง',
  remark: 'ราคาที่เสนอต้องรวมค่าขนส่งถึง DC และภาษีมูลค่าเพิ่มแล้ว\nชำระเงิน 30 วันหลังรับของครบ',
  items: [
    ['กล่องลูกฟูก 3 ชั้น 40×30×20 ซม.', 'พิมพ์ 1 สี โลโก้ตามแบบแนบ', '8,000 ใบ'],
    ['กล่องลูกฟูก 3 ชั้น 60×40×30 ซม.', 'พิมพ์ 1 สี โลโก้ตามแบบแนบ', '4,000 ใบ'],
  ],
  buyerFiles: [
    ['PDF',  'TOR_กล่องลูกฟูก_2609.pdf', '627 KB'],
    ['XLSX', 'แบบฟอร์มใบเสนอราคา.xlsx', '72 KB'],
  ],
  docs: ['ใบเสนอราคาลงนาม (PDF)'],
  specNote: 'ถ้ามี Spec สินค้า / แคตตาล็อก / รายละเอียดทางเทคนิค โปรดแนบมาด้วย',
}

// ---------- ชิ้นส่วนที่ใช้ร่วมกัน ----------
// เหลือง = แถบหัวจดหมาย · เขียว = เส้นคาดและป้าย (สุ่มค่าจากไฟล์โลโก้: เขียว #45905 2 แดง #D14948)
const YEL = '#E9C84A', GRN = '#42904E', INK = '#141b2d', DIM = '#5b6478', LINE = '#e2e5ec'
const WASH = '#eef4ee', SOFT = '#f7f8fa'
const FONT = "-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,'Noto Sans Thai',sans-serif"

const parseFrom = f => {
  const m = f.match(/^\s*(.*?)\s*<(.+)>\s*$/)
  return m ? { name: m[1], email: m[2] } : { name: '', email: f.trim() }
}

const esc = v => String(v).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))

// ป้ายเล็ก ๆ เรียงแนวนอน — ใช้ตารางแทน inline-block เพราะ Outlook ไม่จัดระยะให้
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

// ปุ่มหลักเต็มความกว้างเพื่อให้กดง่ายบนมือถือ ปุ่มรองเป็นขอบบาง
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

// ตารางรายการที่ต้องเสนอราคา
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
        ${esc(name)}<br><span style="font-size:12px;color:${DIM}">${esc(spec)}</span></td>
      <td align="right" style="padding:10px 12px;font-family:${FONT};font-size:14px;font-weight:600;
          color:${INK};white-space:nowrap;vertical-align:top;${i ? `border-top:1px solid ${LINE}` : ''}">
        ${esc(qty)}</td>
    </tr>`).join('')}
  </table>`

// ไฟล์แนบจากผู้ซื้อ — โชว์ชื่อไฟล์อย่างเดียว ไม่แนบไฟล์จริงมากับอีเมล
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

// preheader = ข้อความตัวอย่างที่โผล่ต่อจากหัวเรื่องในกล่องจดหมาย ซ่อนไม่ให้เห็นในตัวอีเมล
const shell = (preheader, inner) => `<!doctype html>
<html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<!-- กันไคลเอนต์ทำอีเมล/เบอร์เป็นลิงก์สีฟ้าเอง (Apple Mail ทำเป็นค่าเริ่มต้น) -->
<meta name="format-detection" content="telephone=no,email=no,address=no">
<style>
  /* จอแคบ: ตารางกว้าง 600 ย่อลงไม่ได้เอง (ตาราง HTML ย่อต่ำกว่าความกว้างขั้นต่ำของเนื้อหาไม่ได้)
     จึงต้องสั่งให้คอลัมน์ซ้าย-ขวาเรียงลงมาแทน  Outlook เดสก์ท็อปไม่อ่าน media query
     แต่ที่นั่นจอกว้างพออยู่แล้ว จึงใช้ 600 ตามเดิม */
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
         <img src="${APP}/cjx-logo.png" alt="CJx" height="36"
              style="display:block;height:36px;width:auto;border:0">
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
       ทางอีเมลหรือโทรศัพท์ หากพบข้อความลักษณะดังกล่าว กรุณาแจ้ง ${REPLY} ทันที<br><br>
       สอบถามการใช้งาน: ${REPLY} · จ–ศ 08:30–17:30<br>
       ${parseFrom(FROM).email === REPLY ? 'มีข้อสงสัย ตอบกลับอีเมลฉบับนี้ได้เลย' : 'อีเมลฉบับนี้ส่งจากระบบอัตโนมัติ กรุณาอย่าตอบกลับที่อยู่ผู้ส่ง'}
     </div>
   </td></tr>
  </table>
 </td></tr>
</table>
</body></html>`

// ---------- ฉบับที่ 1: เปิดบัญชีผู้ขาย ----------
const welcome = d => ({
  subject: 'เชิญเปิดบัญชีผู้ขาย — ระบบประมูลจัดซื้อ CJx',
  html: shell(`${d.company} ได้รับการขึ้นทะเบียนเป็นผู้ขายของ CJx แล้ว`, `
    <div style="font-family:${FONT};font-size:21px;font-weight:700;color:${INK};padding-bottom:10px">
      เปิดบัญชีเพื่อเข้าร่วมประมูลกับ CJx</div>
    <div style="font-family:${FONT};font-size:14px;color:${INK};line-height:1.75">
      สวัสดีครับ คุณ ${esc(d.contact)}<br><br>
      <b>${esc(d.company)}</b> ได้รับการขึ้นทะเบียนเป็นผู้ขายของ CJx เรียบร้อยแล้ว
      ระบบนี้ใช้สำหรับรับประกาศเชิญประมูล เสนอราคา และส่งเอกสารประกอบ
    </div>
    <div style="font-family:${FONT};font-size:14px;color:${INK};line-height:1.75;padding:14px 0 20px">
      <b>รหัสผ่านชั่วคราว</b> ฝ่ายจัดซื้อจะแจ้งท่านทางโทรศัพท์หรือ LINE แยกจากอีเมลฉบับนี้ เพื่อความปลอดภัย
      และเมื่อเข้าระบบครั้งแรก <b>ระบบจะให้ท่านตั้งรหัสผ่านใหม่ของท่านเองทันที</b> ฝ่ายจัดซื้อจะไม่ทราบรหัสใหม่นั้น
    </div>
    ${rows([
      ['รหัสผู้ขาย', esc(d.vendorCode)],
      ['อีเมลเข้าระบบ', esc(d.loginEmail)],
      ['รหัสผ่านชั่วคราว', 'แจ้งทางโทรศัพท์/LINE แยกจากอีเมลฉบับนี้'],
      ['ผู้ดูแลบัญชีของคุณ', esc(d.buyer)],
    ])}
    <div style="padding-top:22px">${button('เข้าสู่ระบบครั้งแรก', APP)}</div>
    <div style="font-family:${FONT};font-size:13px;color:${DIM};line-height:1.75">
      หากรหัสชั่วคราวใช้ไม่ได้ หรือลืมรหัสภายหลัง กด <b style="color:${INK}">“ลืมรหัสผ่าน”</b>
      ที่หน้าเข้าสู่ระบบ ระบบจะส่งลิงก์ตั้งรหัสใหม่ให้ทางอีเมลนี้ ใช้ได้ครั้งเดียว
    </div>
    ${eyebrow('สิ่งที่ควรทราบ')}
    ${checklist([
      'หนึ่งบริษัทหนึ่งบัญชีหลัก และเพิ่มผู้ใช้ในบริษัทของท่านเองได้',
      'งานประเภท “ปิดราคา” ไม่มีผู้ใดเห็นราคาของท่านจนถึงเวลาเปิดซอง แต่ปรับราคาได้ไม่จำกัดจนหมดเวลา',
      'ท่านเห็นเฉพาะงานที่ได้รับเชิญ และเห็นเฉพาะใบเสนอราคาของบริษัทท่านเอง',
    ])}`),
})

// ---------- ฉบับที่ 2: เชิญเข้าร่วมประมูล ----------
const invite = d => ({
  subject: `[เชิญประมูล] ${d.rfq} ${d.title} — ปิดรับ ${d.closesAt}`,
  html: shell(`${d.company} ได้รับเชิญเสนอราคา ปิดรับ ${d.closesAt}`, `
    ${chips([[d.type, true], [d.closesIn, false]])}
    <div style="font-family:${FONT};font-size:12px;font-weight:700;color:${GRN};
        letter-spacing:.05em;padding:14px 0 2px">${esc(d.rfq)}</div>
    <div style="font-family:${FONT};font-size:21px;font-weight:700;color:${INK};padding-bottom:10px">
      ${esc(d.title)}</div>
    <div style="font-family:${FONT};font-size:14px;color:${INK};line-height:1.75">
      CJx ขอเชิญ <b>${esc(d.company)}</b> เข้าร่วมเสนอราคาในงานจัดซื้อดังรายละเอียดด้านล่าง
      กรุณายื่นใบเสนอราคาผ่านระบบก่อนเวลาปิดรับ
    </div>
    ${eyebrow('เงื่อนไขการประมูล')}
    ${rows([
      ['รูปแบบ', d.type === 'เปิดราคา'
        ? `${esc(d.type)} — เห็นราคาของทุกรายแบบเรียลไทม์ (ไม่เห็นชื่อคู่แข่ง) ปรับราคาได้ไม่จำกัดจนหมดเวลา`
        : `${esc(d.type)} — ไม่มีผู้ใดเห็นราคาของกัน แต่ปรับราคาได้ไม่จำกัดจนหมดเวลา`],
      ['ช่วงเวลาประมูล', `${esc(d.opensAt)} — <b>${esc(d.closesAt)}</b> (ตามเวลาระบบ)`],
      ...(d.unsealAt ? [['เปิดซอง', `${esc(d.unsealAt)} พร้อมกันทุกราย`]] : []),
      ...(d.validity ? [['ยืนราคา', esc(d.validity)]] : []),
      ...(d.delivery ? [['ส่งมอบ', esc(d.delivery)]] : []),
      ...(d.loginEmail ? [['เข้าระบบด้วยอีเมล', esc(d.loginEmail)]] : []),
      ...(d.remark ? [['หมายเหตุจากผู้ซื้อ', esc(d.remark).replace(/\n/g, '<br>')]] : []),
    ])}
    ${eyebrow('รายการที่ต้องเสนอราคา')}
    ${itemsTable(d.items)}
    ${d.buyerFiles?.length ? `${eyebrow('เอกสารประกอบจากผู้ซื้อ')}
    ${fileList(d.buyerFiles)}
    <div style="font-family:${FONT};font-size:12px;color:${DIM};padding-top:4px">
      ดาวน์โหลดได้ในระบบหลังเข้าสู่ระบบ — ไม่แนบไฟล์มากับอีเมลเพื่อความปลอดภัยของข้อมูล</div>` : ''}
    ${eyebrow(`เอกสารที่ต้องส่งภายใน 3 วันหลังปิดประมูล`)}
    ${checklist(d.docs)}
    <div style="font-family:${FONT};font-size:13px;color:${DIM};padding-top:8px">
      ${esc(d.specNote)}</div>
    <div style="padding-top:22px">
      ${button('เข้าดูประกาศและยื่นราคา', APP)}${button('ขอสละสิทธิ์ในงานนี้', APP, 'ghost')}
    </div>
    ${note(`<b style="color:${INK}">ช่วงประมูลยังไม่ต้องแนบเอกสาร</b> ให้เน้นเสนอราคาก่อน
      เมื่อปิดประมูลแล้วระบบจะเปิดให้ส่งเอกสารภายใน 3 วัน`)}`),
})

// ---------- ตัวรัน ----------
const TEMPLATES = { welcome, invite }

const [kind, ...rest] = process.argv.slice(2)
const dryRun = rest.includes('--dry-run')
const asEml  = rest.includes('--eml')
const to = rest.find(a => a.includes('@'))

// ---------- หาคีย์: จาก environment variable หรือจากไฟล์ที่บันทึกไว้ด้วย login ----------
const KEY_VAR  = PROVIDER === 'brevo' ? 'BREVO_API_KEY' : 'RESEND_API_KEY'
const KEY_FILE = new URL(`../.mail-key-${PROVIDER}`, import.meta.url)
const PREFIX   = PROVIDER === 'brevo' ? 'xkeysib-' : 're_'

// ค่าตัวอย่างที่เคยเขียนไว้ในคู่มือ — ถ้าเจอค่าเหล่านี้แปลว่าคัดลอกตัวอย่างมา ไม่ใช่คีย์จริง
const EXAMPLES = [
  're_1AbC2dEf_GhIjKlMnOpQrStUvWxYz3456',
  're_xxxxx', 're_xxxxxxxxxxxx', 're_1234567890',
  'xkeysib-fake', 'xkeysib-xxxxx',
]

// คีย์ที่ใช้ได้ต้องเป็น ASCII ไม่มีช่องว่าง และขึ้นต้นถูกต้อง
// (กันเคสที่เจอจริง: วางคำสั่งทั้งบรรทัด วางข้อความไทย วางค่าตัวอย่าง)
const whyBad = k =>
  !k                                ? 'ยังไม่ได้ตั้งค่า'
  : !/^[\x20-\x7E]+$/.test(k)       ? `มีตัวอักษร “${[...k].find(c => c.charCodeAt(0) > 126)}” ที่ใช้ใน API key ไม่ได้`
  : /\s/.test(k)                    ? 'มีช่องว่างอยู่ข้างใน — เหมือนวางคำสั่งทั้งบรรทัดมา ไม่ใช่เฉพาะคีย์'
  : EXAMPLES.includes(k)            ? 'เป็นค่าตัวอย่างที่ยกมาให้ดูรูปแบบ ไม่ใช่คีย์ของบัญชีคุณ'
  : !k.startsWith(PREFIX)           ? `ไม่ได้ขึ้นต้นด้วย ${PREFIX}`
  : null

const readKeyFile = () => { try { return readFileSync(KEY_FILE, 'utf8').trim() } catch { return '' } }

const envKey  = (process.env[KEY_VAR] || '').trim()
const fileKey = readKeyFile()
let key = '', keySource = ''
if (!whyBad(envKey))       { key = envKey;  keySource = KEY_VAR }
else if (!whyBad(fileKey)) { key = fileKey; keySource = 'ไฟล์ที่บันทึกไว้' }

// ---------- บันทึกคีย์ลงไฟล์ครั้งเดียว ไม่ต้องยุ่งกับเชลล์อีก ----------
if (kind === 'login') {
  console.log('วางคีย์แล้วกด Enter (ไม่ต้องใส่เครื่องหมายคำพูด ไม่ต้องพิมพ์ export):')
  const input = readFileSync(0, 'utf8').trim()          // อ่านจาก stdin
  const bad = whyBad(input)
  if (bad) { console.error(`\nใช้ค่านี้ไม่ได้ — ${bad}`); process.exit(1) }
  writeFileSync(KEY_FILE, input + '\n', { mode: 0o600 })
  console.log(`\nบันทึกแล้ว → ${KEY_FILE.pathname.split('/').pop()} (อ่านได้เฉพาะเจ้าของเครื่อง ไม่เข้า git)`)
  if (envKey && whyBad(envKey))
    console.log(`หมายเหตุ: ตัวแปร ${KEY_VAR} ในเชลล์นี้มีค่าที่ใช้ไม่ได้อยู่ สคริปต์จะใช้ค่าจากไฟล์แทนให้เอง`)
  console.log('ตรวจด้วย:  node scripts/send-test-email.mjs check')
  process.exit(0)
}

if (envKey && whyBad(envKey) && key)
  console.log(`(ข้ามค่าใน ${KEY_VAR} เพราะ${whyBad(envKey)} — ใช้คีย์จากไฟล์ที่บันทึกไว้แทน)`)

// อธิบายคีย์โดยไม่เปิดเผยตัวคีย์ ใช้ตอนหาสาเหตุ 401
const describeKey = () => key
  ? `ยาว ${key.length} ตัวอักษร ขึ้นต้น ${key.slice(0, 6)}… ลงท้าย …${key.slice(-4)}`
  : 'ไม่มีค่า'

const keyHelp = () => {
  console.error('\nผู้ให้บริการ: ' + PROVIDER + ' · คีย์จาก' + keySource + ': ' + describeKey())
  console.error('เช็กทีละข้อ:')
  console.error(PROVIDER === 'brevo'
    ? '  1) คีย์ของ Brevo ขึ้นต้นด้วย xkeysib- (SMTP & API → API keys)'
    : '  1) คีย์ของ Resend ขึ้นต้นด้วย re_ ยาวราว 36 ตัวอักษร และโชว์เต็มครั้งเดียวตอนกดสร้าง')
  console.error('  2) บันทึกคีย์ใหม่แบบวางทีเดียวจบ:  node scripts/send-test-email.mjs login')
  console.error('  3) ถ้าเพิ่งสร้างคีย์ใหม่ ตรวจว่าไม่ได้ลบคีย์เดิมที่ยังตั้งค้างอยู่ในเชลล์')
}

// ---------- ตรวจคีย์อย่างเดียว ไม่ส่งอีเมล ----------
if (kind === 'check') {
  if (!key) {
    console.error(`ยังไม่มีคีย์ที่ใช้ได้ — ${whyBad(envKey) || 'ไม่พบ'}`)
    console.error('บันทึกคีย์ครั้งเดียวด้วย:  node scripts/send-test-email.mjs login')
    process.exit(1)
  }

  // Brevo: เช็กว่าคีย์ใช้ได้ และที่อยู่ผู้ส่งผ่านการยืนยัน OTP แล้วหรือยัง
  if (PROVIDER === 'brevo') {
    const r = await fetch('https://api.brevo.com/v3/senders', { headers: { 'api-key': key, accept: 'application/json' } })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) {
      console.error(`คีย์ใช้ไม่ได้ (HTTP ${r.status}): ${j.message || JSON.stringify(j)}`)
      keyHelp(); process.exit(1)
    }
    console.log('คีย์ใช้ได้ ✓ (' + describeKey() + ')')
    const list = j.senders || []
    console.log(list.length ? 'ที่อยู่ผู้ส่งในบัญชีนี้:' : 'ยังไม่มีที่อยู่ผู้ส่ง — ไปเพิ่มที่ Senders แล้วยืนยันด้วยรหัส OTP')
    for (const sn of list) console.log(`  ${sn.email}  ${sn.active ? '✓ ยืนยันแล้ว ส่งได้' : '✗ ยังไม่ยืนยัน'}`)
    const mine = parseFrom(FROM).email
    const ok = list.find(sn => sn.email.toLowerCase() === mine.toLowerCase())
    console.log()
    console.log(ok?.active
      ? `พร้อมส่งในนาม ${mine} ✓`
      : `MAIL_FROM ปัจจุบันคือ ${mine} ซึ่ง${ok ? 'ยังไม่ผ่านการยืนยัน' : 'ยังไม่ได้เพิ่มในบัญชี Brevo'} — ส่งไม่ได้จนกว่าจะยืนยัน`)
    process.exit(ok?.active ? 0 : 1)
  }

  const r = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${key}` } })
  const j = await r.json().catch(() => ({}))

  // คีย์แบบ "Sending access" อ่านรายการโดเมนไม่ได้ตามสิทธิ์ที่ตั้งไว้ — ไม่ใช่คีย์ผิด
  if (/restricted to only send/i.test(j.message || '')) {
    console.log('คีย์ใช้ได้ ✓ (' + describeKey() + ')')
    console.log('เป็นคีย์แบบ Sending access จึงอ่านรายการโดเมนไม่ได้ — ถูกต้องแล้ว ปลอดภัยกว่า Full access')
    console.log('ดูสถานะโดเมนได้ที่ resend.com → Domains · เช็ก DNS ด้วย  node scripts/check-mail-dns.mjs')
    console.log('\nลองส่งจริงเลย:  node scripts/send-test-email.mjs invite delivered@resend.dev')
    process.exit(0)
  }

  if (!r.ok) {
    console.error(`คีย์ใช้ไม่ได้ (HTTP ${r.status}): ${j.message || JSON.stringify(j)}`)
    keyHelp()
    process.exit(1)
  }
  console.log('คีย์ใช้ได้ ✓ (' + describeKey() + ')')
  const list = j.data || []
  console.log(list.length
    ? 'โดเมนในบัญชีนี้:\n' + list.map(d => `  ${d.name} — ${d.status}`).join('\n')
    : 'ยังไม่มีโดเมนในบัญชี — ส่งได้เฉพาะจาก onboarding@resend.dev ถึงอีเมลเจ้าของบัญชีเท่านั้น')
  process.exit(0)
}

if (!TEMPLATES[kind]) {
  console.error(`ใช้: node scripts/send-test-email.mjs <${Object.keys(TEMPLATES).join('|')}|check|login> <อีเมลผู้รับ> [--dry-run|--eml]`)
  process.exit(1)
}

// เช็กจริงว่าโลโก้โหลดได้จาก URL ที่จะใส่ในอีเมล ดีกว่าเตือนลอย ๆ
const logoUrl = `${APP}/cjx-logo.png`
let logoOk = false
try {
  const r = await fetch(logoUrl, { method: 'HEAD', signal: AbortSignal.timeout(8000) })
  logoOk = r.ok && (r.headers.get('content-type') || '').startsWith('image/')
} catch { /* ออฟไลน์ หรือ URL ผิด */ }

console.log(logoOk
  ? `โลโก้: ${logoUrl} ✓`
  : `โลโก้: ${logoUrl} ✗ โหลดไม่ได้ — ในอีเมลจะขึ้นคำว่า CJx แทนรูป
       ถ้า URL ของเว็บไม่ใช่อันนี้ ตั้งให้ถูกด้วย  export APP_URL="https://cjx-ebidding.pages.dev/"`)

// --data=ไฟล์.json ใช้ข้อมูลจริงแทน SAMPLE (คีย์เดียวกับ SAMPLE)
const argVal = name => rest.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const dataFile = argVal('data')
const DATA = dataFile ? { ...SAMPLE, ...JSON.parse(readFileSync(dataFile, 'utf8')) } : SAMPLE
const mail = TEMPLATES[kind](DATA)

// สร้างไฟล์ .eml เพื่อเปิดดูในโปรแกรมอีเมลจริง — เห็นทั้งชื่อผู้ส่ง หัวเรื่อง และการเรนเดอร์
// ไม่มีการส่งออกไปที่ใด จึงใช้ที่อยู่ผู้ส่งของบริษัทได้เลยแม้ DNS ยังไม่พร้อม
if (asEml) {
  // หัวจดหมายที่มีอักขระไทยต้องเข้ารหัสตาม RFC 2047 ไม่งั้นโปรแกรมอีเมลอ่านเป็นตัวขยะ
  const enc = t => /[^\x20-\x7E]/.test(t)
    ? `=?UTF-8?B?${Buffer.from(t, 'utf8').toString('base64')}?=`
    : t
  const fromHeader = FROM.replace(/^(.*?)\s*<(.+)>$/, (_, name, addr) => `${enc(name)} <${addr}>`)
  const body = Buffer.from(mail.html, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n')
  const eml = [
    `From: ${fromHeader}`,
    `To: ${DATA.toName ? `${enc(DATA.toName)} <${to}>` : (to || 'supplier@example.com')}`,
    // --draft: Outlook เปิดไฟล์เป็น "ร่าง" พร้อมกดส่ง (X-Unsent) แทนที่จะเปิดเป็นอีเมลที่ได้รับ
    ...(rest.includes('--draft') ? ['X-Unsent: 1'] : []),
    `Reply-To: ${REPLY}`,
    `Subject: ${enc(mail.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '', body, '',
  ].join('\r\n')

  const file = argVal('out') || `preview-${kind}.eml`
  writeFileSync(file, eml)
  console.log(`ผู้ส่งในไฟล์: ${FROM}`)
  console.log(`หัวเรื่อง: ${mail.subject}`)
  console.log(`สำเร็จ — เขียนไฟล์อีเมลแล้ว (ไม่ได้ส่งออกไปที่ใด)`)
  console.log(`เปิดในโปรแกรมอีเมล:  open ${file}`)
  process.exit(0)
}

if (dryRun) {
  const file = `preview-${kind}.html`
  writeFileSync(file, mail.html)
  console.log(`หัวเรื่อง: ${mail.subject}`)
  console.log('สำเร็จ — เขียนไฟล์ตัวอย่างแล้ว (ยังไม่ได้ส่งอีเมล)')
  console.log(`เปิดดูด้วยคำสั่ง:  open ${file}`)
  process.exit(0)
}

if (!key) {
  console.error(`ยังไม่มีคีย์ที่ใช้ได้ — ${whyBad(envKey) || 'ไม่พบ'}`)
  console.error('บันทึกคีย์ครั้งเดียวด้วย:  node scripts/send-test-email.mjs login')
  console.error('หรือดูหน้าตาอีเมลก่อนโดยไม่ต้องส่ง:  node scripts/send-test-email.mjs ' + kind + ' --dry-run')
  process.exit(1)
}
if (!to) {
  console.error('ต้องระบุอีเมลผู้รับ เช่น  node scripts/send-test-email.mjs ' + kind + ' you@cjmart.co.th')
  process.exit(1)
}

const sender = parseFrom(FROM)
const req = PROVIDER === 'brevo'
  ? {
      url: 'https://api.brevo.com/v3/smtp/email',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: {
        sender: { name: sender.name || undefined, email: sender.email },
        to: [{ email: to }],
        replyTo: { email: REPLY },
        subject: mail.subject,
        htmlContent: mail.html,
      },
    }
  : {
      url: 'https://api.resend.com/emails',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: { from: FROM, to: [to], reply_to: REPLY, subject: mail.subject, html: mail.html },
    }

const res = await fetch(req.url, { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) })
const out = await res.json().catch(() => ({}))

if (!res.ok) {
  console.error(`ส่งไม่สำเร็จ (HTTP ${res.status}): ${out.message || JSON.stringify(out)}`)
  if (res.status === 401) keyHelp()
  if (/domain is not verified|only send testing emails/i.test(out.message || '')) {
    console.error('→ ที่อยู่ผู้ส่ง onboarding@resend.dev ส่งได้เฉพาะอีเมลที่ใช้สมัครบัญชี Resend เท่านั้น')
    console.error('  ถ้าจะส่งหาคนอื่นตอนนี้ ให้ใช้ Brevo ที่ยืนยันรายที่อยู่ได้:')
    console.error('  MAIL_PROVIDER=brevo BREVO_API_KEY=xkeysib-... node scripts/send-test-email.mjs ' + kind + ' ' + to)
  }
  if (/sender.*not valid|not been validated|unrecognized sender/i.test(JSON.stringify(out)))
    console.error(`→ ที่อยู่ ${sender.email} ยังไม่ผ่านการยืนยันใน Brevo — เพิ่มที่ Senders แล้วกรอกรหัส OTP ที่ส่งไปที่อยู่นั้น`)
  process.exit(1)
}

console.log(`ส่งออกแล้วจริง → ${to}`)
console.log(`ในนาม: ${FROM}`)
console.log(`หัวเรื่อง: ${mail.subject}`)
console.log(`id: ${out.id || out.messageId || '-'}`)
if (PROVIDER === 'brevo')
  console.log('เช็ก junk ด้วย — DKIM เป็นของ Brevo ยังไม่ aligned กับ cjmart.co.th (DMARC p=quarantine)')
