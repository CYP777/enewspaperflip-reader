import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useApi } from '../api.js'
import Cover from '../Cover.jsx'
import { formatShortDate, SITE } from '../news.js'
import { EditionError } from './Read.jsx'

const COVER_URL_MS = 4 * 60 * 1000 // Signed cover links stop working after 5 minutes.
const label = (e) => e.title ?? formatShortDate(new Date(e.date))

export default function PickEdition() {
  const { data, error, retry } = useApi('/editions/latest')
  const [slug, setSlug] = useState(null)
  const loadedAt = useRef(0)

  useEffect(() => {
    if (data) loadedAt.current = Date.now()
  }, [data])

  const title = <title>{`เลือกฉบับหนังสือพิมพ์ | ${SITE}`}</title>
  if (!data) return <>{title}<EditionError error={error} onRetry={retry} /></>

  const { editions } = data
  const current = editions.find((e) => e.slug === slug) ?? editions[0]
  if (!current) return <>{title}<p className="loading">ยังไม่มีฉบับที่เผยแพร่</p></>
  const recent = editions.filter((e) => e !== current).slice(0, 9)

  function choose(event) {
    setSlug(event.target.value)
    if (Date.now() - loadedAt.current > COVER_URL_MS) retry()
  }

  return (
    <div className="picker">
      {title}
      <section className="picker-current" aria-labelledby="current-edition">
        <div className="picker-head">
          <h1 id="current-edition" aria-live="polite">
            {current.title ?? `ฉบับวันที่ ${label(current)}`}
          </h1>
          {/* Always shows its label; choosing a date changes the cover below. */}
          <select aria-label="อ่านฉบับย้อนหลัง" value="" onChange={choose}>
            <option value="" disabled hidden>อ่านฉบับย้อนหลัง</option>
            {editions.map((e) => <option key={e.slug} value={e.slug}>{label(e)}</option>)}
          </select>
        </div>
        <p>*อ่านหนังสือพิมพ์ฉบับใหม่ได้ทุกวัน ตั้งแต่ 05.00 น.</p>
        <Link className="picker-cover" to={`/read/${current.slug}`} tabIndex={-1} aria-hidden="true">
          <Cover key={current.slug} edition={current} />
        </Link>
        <Link className="picker-read" to={`/read/${current.slug}`}>
          อ่านเนื้อหาฉบับเต็ม <span aria-hidden="true">→</span>
        </Link>
      </section>
      <section className="picker-recent" aria-labelledby="recent-editions">
        <h2 id="recent-editions">หนังสือพิมพ์ฉบับล่าสุด</h2>
        {recent.length > 0 ? (
          <ul>
            {recent.map((e) => (
              <li key={e.slug}>
                <Link to={`/read/${e.slug}`} title={`หนังสือพิมพ์ฉบับวันที่ ${label(e)}`}>
                  <Cover edition={e} size="small" />
                  {label(e)}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p>ยังไม่มีฉบับอื่น</p>}
        <Link className="picker-all" to="/editions">ดูฉบับทั้งหมด</Link>
      </section>
    </div>
  )
}
