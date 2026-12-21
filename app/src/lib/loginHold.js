// ตอนเลื่อนเข้าสู่ระบบ: กันไม่ให้ App เปลี่ยนหน้าเองทันทีที่ Supabase แจ้ง SIGNED_IN
// แต่ให้รอจนคลื่น sweep พร้อม แล้วค่อยเปลี่ยนหน้า "ใต้คลื่น" (commit ใน change ของ sweepPage)
let current = null

export function beginLoginHold(timeoutMs = 15000) {
  let resolve, reject
  const ready = new Promise((a, b) => { resolve = a; reject = b })
  const hold = { ready, resolve, reject }
  hold.timer = setTimeout(() => {
    if (current === hold) current = null
    reject(new Error('โหลดข้อมูลผู้ใช้ไม่ทัน ลองเลื่อนอีกครั้ง'))
  }, timeoutMs)
  current = hold
  return hold
}

// App เรียกตอนได้ SIGNED_IN: ถ้ามีการรออยู่ คืน hold นั้นแล้วล้างทิ้ง (ใช้ได้ครั้งเดียว)
export function takeLoginHold() {
  const h = current
  current = null
  if (h) clearTimeout(h.timer)
  return h
}

export function cancelLoginHold(hold) {
  if (current === hold) { current = null; clearTimeout(hold.timer) }
}
