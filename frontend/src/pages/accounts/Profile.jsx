import { useState } from 'react'
import { Link, Navigate, useLocation, useOutletContext } from 'react-router'
import { Field, Form, FormPage } from '../../components/FormPage.jsx'
import Status from '../../components/Status.jsx'
import { post } from '../../lib/api.js'

export default function Profile() {
  const { user, setUser } = useOutletContext()
  const location = useLocation()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  if (user === undefined) return <Status />
  if (user === null) return <Navigate to="/login" state={{ from: location }} replace />

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setSaved(false)
    try {
      setUser((await post('/auth/profile', { name: new FormData(event.currentTarget).get('name') })).user)
      setSaved(true)
    } catch (e) {
      if (e.status === 401) return setUser(null) // the session ended meanwhile
      setError(e.message)
    }
    setBusy(false)
  }

  return (
    <FormPage title="แก้ไขโปรไฟล์">
      <Form onSubmit={submit} onChange={() => setSaved(false)}>
        <Field label="ชื่อที่แสดง" name="name" autoComplete="name" maxLength={80} defaultValue={user.name} required />
        <Field label="อีเมล" hint="ใช้เข้าสู่ระบบ ยังเปลี่ยนไม่ได้" type="email" value={user.email} readOnly />
        {error && <p className="error" role="alert">{error}</p>}
        {saved && <p className="notice" role="status">บันทึกแล้ว</p>}
        <button className="button" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
      </Form>
      <p><Link to="/forgot-password">เปลี่ยนรหัสผ่าน</Link></p>
    </FormPage>
  )
}
