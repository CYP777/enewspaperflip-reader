import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useOutletContext, useParams } from 'react-router'
import { get, post, useApi } from '../../lib/api.js'
import { SITE } from '../../lib/news.js'
import Status from '../../components/Status.jsx'

// Mock payment provider. The buttons only report a result: access comes from the backend's webhook.
export default function Pay() {
  const { id } = useParams()
  const { user, setUser } = useOutletContext()
  const location = useLocation()
  const navigate = useNavigate()
  const { data, error: loadError, retry } = useApi(`/payments/${id}`)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user === null) return <Navigate to="/login" state={{ from: location }} replace />
  if (!data || user === undefined) return <Status error={loadError} onRetry={retry} />

  const { payment } = data

  async function pay(success) {
    setBusy(true)
    setError('')
    try {
      const result = (await post(`/payments/${id}/mock`, { success })).payment
      if (result.status === 'paid') {
        setUser((await get('/auth/me')).user)
        return navigate('/newspaper', { replace: true, state: location.state })
      }
      retry()
    } catch (e) {
      if (e.status === 401) return setUser(null)
      setError(e.message)
    }
    setBusy(false)
  }

  return (
    <section className="auth">
      <title>{`ชำระเงิน | ${SITE}`}</title>
      <h1>ชำระเงิน</h1>
      <p className="price"><strong>{payment.amount.toLocaleString('th-TH')}</strong> บาท</p>
      <p>สมาชิก {payment.days} วัน ไม่มีการต่ออายุอัตโนมัติ</p>
      {payment.status === 'pending' && (
        <>
          <p className="notice">หน้าชำระเงินจำลอง ไม่มีการเก็บเงินจริง เลือกผลที่ต้องการทดสอบ</p>
          <div className="pay-actions">
            <button type="button" className="button" disabled={busy} onClick={() => pay(true)}>
              {busy ? 'กำลังดำเนินการ…' : 'จ่ายเงินสำเร็จ'}
            </button>
            <button type="button" className="link" disabled={busy} onClick={() => pay(false)}>จ่ายเงินไม่สำเร็จ</button>
          </div>
        </>
      )}
      {payment.status === 'failed' && <p className="error" role="alert">ชำระเงินไม่สำเร็จ ยังไม่มีการเปิดสมาชิก</p>}
      {payment.status === 'paid' && <p role="status">ชำระเงินรายการนี้แล้ว</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <p>
        <Link to="/newspaper" state={location.state}>
          {payment.status === 'paid' ? 'ไปอ่านหนังสือพิมพ์' : 'กลับไปเลือกแพ็กเกจ'}
        </Link>
      </p>
    </section>
  )
}
