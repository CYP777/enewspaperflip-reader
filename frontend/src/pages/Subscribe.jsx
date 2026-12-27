import { useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router'
import { post, useApi } from '../api.js'
import { formatDate, SITE } from '../news.js'
import { Status } from '../Story.jsx'

export default function Subscribe() {
  const { user, setUser } = useOutletContext()
  const location = useLocation()
  const navigate = useNavigate()
  const { data, error: loadError, retry } = useApi('/plans')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!data || user === undefined) return <Status error={loadError} onRetry={retry} />

  const title = <title>{`สมาชิก | ${SITE}`}</title>
  const from = location.state?.from?.pathname ?? '/'

  if (user?.subscription) {
    const plan = data.plans.find((p) => p.id === user.subscription.planId)
    return (
      <section className="member" role="status">
        {title}
        <h1>คุณเป็นสมาชิก{plan?.name}แล้ว</h1>
        <p>อ่านข่าวเฉพาะสมาชิกได้ทุกเรื่องถึงวันที่ {formatDate(user.subscription.expiresAt)}</p>
        <p>ไม่มีการต่ออายุอัตโนมัติ</p>
        <Link className="button" to={from}>{from === '/' ? 'ไปหน้าแรก' : 'กลับไปอ่านต่อ'}</Link>
      </section>
    )
  }

  async function subscribe(planId) {
    if (!user) return navigate('/login', { state: { from: location } })
    setBusy(true)
    setError('')
    try {
      setUser((await post('/subscription', { planId })).user)
    } catch (e) {
      if (e.status === 401) setUser(null)
      setError(e.message)
    }
    setBusy(false)
  }

  return (
    <section className="subscribe">
      {title}
      <h1>อ่านข่าวเฉพาะสมาชิกได้ทุกเรื่อง</h1>
      <p>เลือกระยะเวลาที่ต้องการ ครบกำหนดแล้วสิ้นสุดเอง ไม่มีการต่ออายุอัตโนมัติ</p>
      <p className="notice">โหมดทดลอง: กดสมัครแล้วใช้งานได้ทันที ยังไม่มีการเก็บเงินจริง</p>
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
