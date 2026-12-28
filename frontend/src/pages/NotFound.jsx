import { Link } from 'react-router'
import { SITE } from '../lib/news.js'

export default function NotFound() {
  return (
    <section className="member">
      <title>{`ไม่พบหน้านี้ | ${SITE}`}</title>
      <h1>ไม่พบหน้านี้</h1>
      <p>ลิงก์อาจไม่ถูกต้องหรือข่าวถูกลบไปแล้ว</p>
      <Link className="button" to="/">ไปหน้าแรก</Link>
    </section>
  )
}
