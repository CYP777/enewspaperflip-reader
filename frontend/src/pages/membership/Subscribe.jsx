import { useState } from 'react'
import { useLocation, useNavigate, useOutletContext } from 'react-router'
import { post, useApi } from '../../lib/api.js'
import { SITE } from '../../lib/news.js'
import Status from '../../components/Status.jsx'

export default function Subscribe() {
  const { user, setUser } = useOutletContext()
  const location = useLocation()
  const navigate = useNavigate()
  const { data, error: loadError, retry } = useApi('/plans')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!data) return <Status error={loadError} onRetry={retry} />

  async function subscribe(planId) {
    if (!user) return navigate('/login', { state: { from: location } })
    setBusy(true)
    setError('')
    try {
      const { payment } = await post('/payments', { planId })
      navigate(`/pay/${payment.id}`, { state: location.state })
    } catch (e) {
      if (e.status === 401) setUser(null)
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <section className="subscribe">
      <title>{`สมัครสมาชิก | ${SITE}`}</title>
      <h1>สมัครสมาชิกเพื่ออ่านหนังสือพิมพ์</h1>
      <p>อ่านฉบับเต็มได้ทุกวัน พร้อมข่าวเฉพาะสมาชิกทุกเรื่อง</p>
      <p>เลือกระยะเวลาที่ต้องการ ครบกำหนดแล้วสิ้นสุดเอง ไม่มีการต่ออายุอัตโนมัติ</p>
      <div className="plans">
        {data.plans.map((plan) => (
          <section key={plan.id}>
            <h2>{plan.name}</h2>
            <p className="price"><strong>{plan.price.toLocaleString('th-TH')}</strong> บาท</p>
            <p>ใช้งานได้ {plan.days} วัน</p>
            <button type="button" className="button" disabled={busy} onClick={() => subscribe(plan.id)}>
              {user ? `สมัคร${plan.name}` : 'เข้าสู่ระบบเพื่อสมัคร'}
            </button>
          </section>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  )
}
