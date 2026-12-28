import { useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router'
import { Field, Form, FormPage } from '../../components/FormPage.jsx'
import { post } from '../../lib/api.js'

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
    <FormPage title="ตั้งรหัสผ่านใหม่">
      {token ? (
        <Form onSubmit={submit}>
          <Field
            label="รหัสผ่านใหม่"
            hint="อย่างน้อย 8 ตัวอักษร ตั้งแล้วทุกเครื่องจะต้องเข้าสู่ระบบใหม่"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" disabled={busy}>{busy ? 'กำลังดำเนินการ…' : 'บันทึกรหัสผ่านใหม่'}</button>
        </Form>
      ) : (
        <p>ลิงก์ไม่ครบ กรุณาเปิดจากลิงก์ที่ได้รับอีกครั้ง</p>
      )}
      <p><Link to="/forgot-password">ขอลิงก์ใหม่</Link></p>
    </FormPage>
  )
}
