import { useState } from 'react'
import { Link, Navigate, useLocation, useOutletContext } from 'react-router'
import { post } from '../../lib/api.js'
import { SITE } from '../../lib/news.js'

export default function AuthForm({ mode }) {
  const { user, setUser } = useOutletContext()
  const { state } = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const registering = mode === 'register'
  const title = registering ? 'สมัครบัญชี' : 'เข้าสู่ระบบ'

  // Also the redirect after a successful submit.
  if (user) return <Navigate to={state?.from?.pathname ?? '/'} state={state?.from?.state} replace />

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = Object.fromEntries(new FormData(event.currentTarget))
      setUser((await post(`/auth/${mode}`, body)).user)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <section className="auth">
      <title>{`${title} | ${SITE}`}</title>
      <h1>{title}</h1>
      {state?.passwordReset && <p className="notice" role="status">ตั้งรหัสผ่านใหม่แล้ว เข้าสู่ระบบด้วยรหัสผ่านใหม่ได้เลย</p>}
      <form onSubmit={submit}>
        {registering && (
          <label>
            ชื่อที่แสดง
            <input name="name" autoComplete="name" maxLength={80} required />
          </label>
        )}
        <label>
          อีเมล
          <input name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
        <label>
          รหัสผ่าน
          <input
            name="password"
            type="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            minLength={registering ? 8 : undefined}
            maxLength={128}
            aria-describedby={registering ? 'password-hint' : undefined}
            required
          />
          {registering && <small id="password-hint">อย่างน้อย 8 ตัวอักษร</small>}
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={busy}>{busy ? 'กำลังดำเนินการ…' : title}</button>
      </form>
      {!registering && <p><Link to="/forgot-password" state={state}>ลืมรหัสผ่าน?</Link></p>}
      <p>
        {registering ? 'มีบัญชีอยู่แล้ว? ' : 'ยังไม่มีบัญชี? '}
        <Link to={registering ? '/login' : '/register'} state={state} replace>
          {registering ? 'เข้าสู่ระบบ' : 'สมัครบัญชี'}
        </Link>
      </p>
    </section>
  )
}
