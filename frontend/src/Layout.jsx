import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { get, post } from './api.js'
import { categories, formatToday, SITE } from './news.js'

const accountPages = ['/login', '/register', '/forgot-password', '/reset-password']

export default function Layout() {
  // undefined = still checking the session, null = signed out
  const [user, setUser] = useState()
  const [error, setError] = useState('')
  const [today] = useState(() => formatToday(Date.now()))
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    get('/auth/me').then(
      (data) => setUser(data.user),
      () => setUser(null),
    )
  }, [])

  // Signing in from a page returns there; moving between login and register keeps the target.
  const from = accountPages.includes(location.pathname) ? location.state?.from : location

  async function logout() {
    setError('')
    try {
      await post('/auth/logout')
      setUser(null)
      navigate('/')
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      <a className="skip" href="#main">ข้ามไปเนื้อหา</a>
      <header>
        <div className="masthead wrap">
          <Link to="/" className="logo" aria-label={`${SITE} หน้าแรก`}>
            พลิก<span>ข่าว</span>
          </Link>
          <p className="today">{today}</p>
          <div className="account">
            {user === null && (
              <>
                <Link to="/login" state={{ from }}>เข้าสู่ระบบ</Link>
                <Link to="/register" state={{ from }} className="hide-small">สมัครบัญชี</Link>
              </>
            )}
            {user && (
              <>
                <span className="user-name">{user.name}</span>
                <button type="button" className="link" onClick={logout}>ออกจากระบบ</button>
              </>
            )}
            {user !== undefined && (
              <Link to="/subscribe" className="button gold">
                {user?.subscription ? 'สมาชิกของฉัน' : 'สมัครสมาชิก'}
              </Link>
            )}
          </div>
        </div>
        <nav aria-label="หมวดข่าว">
          <div className="wrap">
            <NavLink to="/" end>หน้าแรก</NavLink>
            {Object.entries(categories).map(([slug, name]) => (
              <NavLink key={slug} to={`/category/${slug}`}>{name}</NavLink>
            ))}
            <NavLink to="/read">อ่านฉบับพิมพ์</NavLink>
          </div>
        </nav>
      </header>
      {error && <p className="error wrap" role="alert">{error}</p>}
      <main id="main" className="wrap" tabIndex={-1}>
        <Outlet context={{ user, setUser }} />
      </main>
      <footer>
        <div className="wrap">
          <strong>{SITE}</strong>
          <p>บทความข่าวบนเว็บเป็นเนื้อหาสมมติสำหรับสาธิตระบบ ไม่รวมหนังสือพิมพ์ฉบับพิมพ์</p>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  )
}
