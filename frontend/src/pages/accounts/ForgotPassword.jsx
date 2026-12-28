import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { post } from '../../lib/api.js'
import { SITE } from '../../lib/news.js'

export default function ForgotPassword() {
  const { state } = useLocation()
  const [sentTo, setSentTo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const email = new FormData(event.currentTarget).get('email')
    try {
      await post('/auth/forgot-password', { email })
      setSentTo(email)
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  return (
    <section className="auth">
      <title>{`ลืมรหัสผ่าน | ${SITE}`}</title>
      <h1>ลืมรหัสผ่าน</h1>
      {sentTo ? (
        <div role="status">
          <p>ถ้า {sentTo} มีบัญชีอยู่ เราได้ส่งลิงก์ตั้งรหัสผ่านใหม่ไปให้แล้ว ลิงก์ใช้ได้ 30 นาที</p>
          {import.meta.env.DEV && <p className="notice">โหมดทดลอง: ยังไม่ส่งอีเมลจริง ดูลิงก์ได้ใน log ของ backend</p>}
        </div>
      ) : (
        <form onSubmit={submit}>
          <label>
            อีเมลที่ใช้สมัคร
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" disabled={busy}>{busy ? 'กำลังดำเนินการ…' : 'ขอลิงก์ตั้งรหัสผ่านใหม่'}</button>
        </form>
      )}
      <p><Link to="/login" state={state}>กลับไปเข้าสู่ระบบ</Link></p>
    </section>
  )
}
