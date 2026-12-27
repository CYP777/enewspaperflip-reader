import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { get, useApi } from '../api.js'
import { formatDate, SITE, todaySlug } from '../news.js'
import Paywall from '../Paywall.jsx'
import { Status } from '../Story.jsx'
import NotFound from './NotFound.jsx'

export function ReadToday() {
  return <Navigate to={`/read/${todaySlug()}`} replace />
}

export default function Read() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const path = `/flipbook/${encodeURIComponent(slug)}`
  const { data, error } = useApi(path)

  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(slug)
  const date = isDate ? new Date(`${slug}T00:00:00+07:00`) : null
  if (error?.status === 404 || (date && Number.isNaN(date.getTime()))) return <NotFound />
  const title = date ? `ฉบับวันที่ ${formatDate(date)}` : slug

  return (
    <section className="epaper">
      <title>{`${title} | ${SITE}`}</title>
      <div className="epaper-bar wrap">
        <h1>{title}</h1>
        <label>
          เลือกวันที่
          <input
            type="date"
            value={isDate ? slug : ''}
            max={todaySlug()}
            onChange={(e) => e.target.value && navigate(`/read/${e.target.value}`)}
          />
        </label>
      </div>
      {data && <Flipbook key={slug} slug={slug} title={title} path={path} grant={data} />}
      {!data && (error?.status === 401 || error?.status === 403
        ? <Paywall>เปิดอ่านหนังสือพิมพ์ฉบับเต็มได้ทุกวัน</Paywall>
        : <Status error={error} />)}
    </section>
  )
}

// Hands the iframe its token; message types are defined in cypenewsflip docs/embed.md.
function Flipbook({ slug, title, path, grant }) {
  const frame = useRef(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function onMessage(event) {
      const target = frame.current?.contentWindow
      if (event.origin !== grant.origin || event.source !== target) return
      const send = (token) => target.postMessage(
        { type: 'flipbook:token', token, shareUrl: `${location.origin}/read/${slug}` },
        grant.origin,
      )

      if (event.data?.type === 'flipbook:ready') send(grant.token)
      if (event.data?.type === 'flipbook:token_expired') {
        try {
          send((await get(path)).token)
          setError(null)
        } catch (e) {
          setError(e)
        }
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [path, grant, slug])

  // Signed out or membership ended while reading.
  if (error?.status === 401 || error?.status === 403) {
    return <Paywall>เปิดอ่านหนังสือพิมพ์ฉบับเต็มได้ทุกวัน</Paywall>
  }
  return (
    <>
      {error && <p className="error wrap" role="alert">{error.message}</p>}
      <iframe
        ref={frame}
        src={`${grant.origin}/embed/${slug}`}
        title={title}
        allow="clipboard-write; web-share"
        allowFullScreen
      />
    </>
  )
}
