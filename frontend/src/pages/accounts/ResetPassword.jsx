import { useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router'
import { post } from '../../lib/api.js'
import { SITE } from '../../lib/news.js'

// Opened from the link: /reset-password#<token>
export default function ResetPassword() {
  const { setUser } = useOutletContext()
  const token = useLocation().hash.slice(1)
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await post('/auth/reset-password', { token, password: new FormData(event.currentTarget).get('password') })
      setUser(null) // every device was signed out, this one included
      navigate('/login', { replace: true, state: { passwordReset: true } })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <section className="auth">
      <title>{`ตั้งรหัสผ่านใหม่ | ${SITE}`}</title>
      <h1>ตั้งรหัสผ่านใหม่</h1>
      {token ? (
        <form onSubmit={submit}>
          <label>
            รหัสผ่านใหม่
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              aria-describedby="password-hint"
              required
            />
            <small id="password-hint">อย่างน้อย 8 ตัวอักษร ตั้งแล้วทุกเครื่องจะต้องเข้าสู่ระบบใหม่</small>
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" disabled={busy}>{busy ? 'กำลังดำเนินการ…' : 'บันทึกรหัสผ่านใหม่'}</button>
        </form>
      ) : (
        <p>ลิงก์ไม่ครบ กรุณาเปิดจากลิงก์ที่ได้รับอีกครั้ง</p>
      )}
      <p><Link to="/forgot-password">ขอลิงก์ใหม่</Link></p>
    </section>
  )
}
