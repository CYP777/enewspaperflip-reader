import { Link, useLocation, useOutletContext } from 'react-router'
import { SITE } from '../lib/news.js'

export default function Paywall({ children }) {
  const { user } = useOutletContext()
  const location = useLocation()
  return (
    <section className="paywall">
      <h2>อ่านต่อด้วยสมาชิก{SITE}</h2>
      <p>{children} เลือกได้ทั้งรายเดือนและรายปี</p>
      <Link className="button gold" to="/newspaper" state={{ from: location }}>ดูแพ็กเกจ</Link>
      {user === null && (
        <p>เป็นสมาชิกอยู่แล้ว? <Link to="/login" state={{ from: location }}>เข้าสู่ระบบ</Link></p>
      )}
    </section>
  )
}
