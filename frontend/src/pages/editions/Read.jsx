import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { get, useApi } from '../../lib/api.js'
import { formatDate, formatShortDate, SITE } from '../../lib/news.js'
import EditionError from '../../components/EditionError.jsx'
import Status from '../../components/Status.jsx'
import NotFound from '../NotFound.jsx'

export default function Read() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const path = `/flipbook/${encodeURIComponent(slug)}`
  const { data, error, retry } = useApi(path)

  const editions = useApi('/editions/latest').data?.editions ?? []

  const date = /^\d{4}-\d{2}-\d{2}$/.test(slug) ? new Date(slug) : null
  if (error?.status === 404 || (date && Number.isNaN(date.getTime()))) return <NotFound />
  const title = date ? `ฉบับวันที่ ${formatDate(date)}` : slug
  const heading = <title>{`${title} | ${SITE}`}</title>
  if (error) return <>{heading}<EditionError error={error} onRetry={retry} /></>

  return (
    <section className="epaper">
      {heading}
      <h1 className="sr-only">{title}</h1>
      <div className="epaper-bar">
        <Link to="/newspaper" aria-label="กลับไปหน้าเลือกฉบับ">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg>
        </Link>
        <select aria-label="เลือกฉบับ" value={slug} onChange={(e) => navigate(`/read/${e.target.value}`)}>
          {/* The open edition may be missing from the list, e.g. a magazine or while loading. */}
          {!editions.some((e) => e.slug === slug) && (
            <option value={slug}>{date ? formatShortDate(date) : slug}</option>
          )}
          {editions.map((e) => (
            <option key={e.slug} value={e.slug}>{e.title ?? formatShortDate(new Date(e.date))}</option>
          ))}
        </select>
      </div>
      <Flipbook key={slug} slug={slug} title={title} path={path} grant={data} />
    </section>
  )
}

// Shows one loading message until the Flipbook has something to show. Its own loading message stays
// hidden (site.css): switching to it would restart the spinner, which then stalls while the book is built.
// Hands the iframe its token; message types are defined in cypenewsflip docs/embed.md.
function Flipbook({ slug, title, path, grant }) {
  const frame = useRef(null)
  const [error, setError] = useState(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!grant) return
    async function onMessage(event) {
      const target = frame.current?.contentWindow
      if (event.origin !== grant.origin || event.source !== target) return
      const send = (token) => target.postMessage(
        { type: 'flipbook:token', token, shareUrl: `${location.origin}/read/${slug}` },
        grant.origin,
      )

      if (event.data?.type === 'flipbook:ready') send(grant.token)
      if (event.data?.type === 'flipbook:loaded') setLoaded(true)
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
    return <EditionError error={error} />
  }
  return (
    <>
      {error && <p className="error" role="alert">{error.message}</p>}
      {!loaded && !error && <Status />}
      {grant && (
        <iframe
          ref={frame}
          src={`${grant.origin}/embed/${slug}?bg=transparent`}
          title={title}
          allow="clipboard-write; web-share"
          allowFullScreen
        />
      )}
    </>
  )
}
