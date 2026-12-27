import { Link } from 'react-router'
import { categories, formatDateTime, mostRead } from './news.js'

export function Meta({ article }) {
  return (
    <p className="meta">
      <span>{categories[article.category]}</span>
      <time dateTime={new Date(article.publishedAt).toISOString()}>
        {formatDateTime(article.publishedAt)}
      </time>
      {article.premium && <b>เฉพาะสมาชิก</b>}
    </p>
  )
}

export function Story({ article, variant = '', level: Heading = 'h3' }) {
  return (
    <article className={`story ${variant}`}>
      {/* The headline link covers the whole card; alt is empty to avoid repeating it. */}
      <img src={article.image} alt="" width="1280" height="720" />
      <div>
        <Heading><Link to={`/news/${article.id}`}>{article.title}</Link></Heading>
        {variant === 'lead' && <p className="summary">{article.summary}</p>}
        <Meta article={article} />
      </div>
    </article>
  )
}

export function MostRead({ articles }) {
  return (
    <section className="most-read" aria-labelledby="most-read">
      <h2 id="most-read">อ่านมากที่สุด</h2>
      <ol>
        {mostRead(articles).map((a) => (
          <li key={a.id}><Link to={`/news/${a.id}`}>{a.title}</Link></li>
        ))}
      </ol>
    </section>
  )
}

export function Status({ error, onRetry }) {
  if (!error) return <p className="loading" role="status">กำลังโหลด…</p>
  return (
    <div className="loading" role="alert">
      <p>{error.message}</p>
      <button type="button" className="button" onClick={onRetry}>ลองใหม่</button>
    </div>
  )
}
