import { useState } from 'react'
import { Link, Navigate, useLocation, useOutletContext } from 'react-router'
import { Field, Form, FormPage } from '../../components/FormPage.jsx'
import { post } from '../../lib/api.js'

export default function AuthForm({ mode }) {
  const { user, setUser } = useOutletContext()
  const { state } = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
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
    <FormPage title={title}>
      {state?.passwordReset && <p className="notice" role="status">ตั้งรหัสผ่านใหม่แล้ว เข้าสู่ระบบด้วยรหัสผ่านใหม่ได้เลย</p>}
      <Form onSubmit={submit}>
        {registering && <Field label="ชื่อที่แสดง" name="name" autoComplete="name" maxLength={80} required />}
        <Field label="อีเมล" name="email" type="email" autoComplete="email" maxLength={254} required />
        <Field
          label="รหัสผ่าน"
          hint={registering ? 'อย่างน้อย 8 ตัวอักษร' : undefined}
          name="password"
          type={showPassword ? 'text' : 'password'}
          autoComplete={registering ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          minLength={registering ? 8 : undefined}
          maxLength={128}
          required
          inside={
            <button
              type="button"
              className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-sm border-0 bg-transparent p-0 text-muted hover:text-brand"
              aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
              onClick={() => setShowPassword(!showPassword)}
            >
              <svg viewBox="0 0 24 24" className="w-[22px] fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]" aria-hidden="true">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword && <path d="M4 4l16 16" />}
              </svg>
            </button>
          }
        >
          {!registering && <Link to="/forgot-password" state={state} className="justify-self-end text-[.9rem]">ลืมรหัสผ่าน?</Link>}
        </Field>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={busy}>{busy ? 'กำลังดำเนินการ…' : title}</button>
      </Form>
      <p className="border-t border-line pt-5 text-center">
        {registering ? 'มีบัญชีอยู่แล้ว? ' : 'ยังไม่มีบัญชี? '}
        <Link to={registering ? '/login' : '/register'} state={state} replace>
          {registering ? 'เข้าสู่ระบบ' : 'สร้างบัญชีใหม่'}
        </Link>
      </p>
    </FormPage>
  )
}
