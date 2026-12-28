import { Link, useSearchParams } from 'react-router'
import { useApi } from '../../lib/api.js'
import Cover from '../../components/Cover.jsx'
import { formatDate, formatMonth, SITE, todaySlug } from '../../lib/news.js'
import EditionError from '../../components/EditionError.jsx'

export default function Editions() {
  const [params, setParams] = useSearchParams()
  const thisMonth = todaySlug().slice(0, 7)
  const asked = params.get('month') ?? ''
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : thisMonth
  const { data, error, retry } = useApi(`/editions?month=${month}`)

  return (
    <>
      <title>{`ฉบับทั้งหมด | ${SITE}`}</title>
      <div className="editions-bar">
        <h1>ฉบับ{formatMonth(`${month}-01`)}</h1>
        <label>
          เลือกเดือน
          <input
            type="month"
            value={month}
            max={thisMonth}
            onChange={(e) => e.target.value && setParams({ month: e.target.value })}
          />
        </label>
      </div>
      {!data && <EditionError error={error} onRetry={retry} />}
      {data?.editions.length === 0 && <p className="loading">ไม่มีฉบับในเดือนนี้</p>}
      {data?.editions.length > 0 && (
        <ul className="editions">
          {data.editions.map((e) => (
            <li key={e.slug}>
              <Link to={`/read/${e.slug}`}>
                <Cover edition={e} size="small" />
                {e.title ?? formatDate(new Date(e.date))}
                {e.title && <small>{formatDate(new Date(e.date))}</small>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
