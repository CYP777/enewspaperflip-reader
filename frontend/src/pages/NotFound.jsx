import { Link } from 'react-router'
import { SITE } from '../lib/news.js'

export default function NotFound() {
  return (
    <section className="not-found">
      <title>{`ไม่พบหน้านี้ | ${SITE}`}</title>
      <p className="code" aria-hidden="true">404</p>
      <h1>ไม่พบหน้านี้</h1>
      <div className="actions">
        <Link className="button" to="/">ไปหน้าแรก</Link>
        <Link className="button gold" to="/newspaper">อ่านหนังสือพิมพ์</Link>
      </div>
    </section>
  )
}
