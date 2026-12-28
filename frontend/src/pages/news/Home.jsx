import { Link } from 'react-router'
import { useApi } from '../../lib/api.js'
import { categories, SITE } from '../../lib/news.js'
import Status from '../../components/Status.jsx'
import { MostRead, Story } from '../../components/Story.jsx'

export default function Home() {
  const { data, error, retry } = useApi('/articles')
  if (!data) return <Status error={error} onRetry={retry} />

  const [lead, ...rest] = data.articles
  if (!lead) return <p className="loading">ยังไม่มีข่าว</p>

  return (
    <>
      <title>{`${SITE} – ข่าวล่าสุดวันนี้`}</title>
      <h1 className="sr-only">ข่าวล่าสุดวันนี้</h1>
      <section className="top" aria-label="ข่าวเด่น">
        <Story article={lead} variant="lead" level="h2" />
        <div className="top-list">
          {rest.slice(0, 4).map((a) => <Story key={a.id} article={a} variant="row" level="h2" />)}
        </div>
      </section>
      <MostRead articles={data.articles} />
      <div className="sections">
        {Object.entries(categories).map(([slug, name]) => {
          const [first, ...others] = data.articles.filter((a) => a.category === slug)
          return first && (
            <section key={slug}>
              <h2><Link to={`/category/${slug}`}>{name}</Link></h2>
              <Story article={first} />
              {others.slice(0, 3).map((a) => <Story key={a.id} article={a} variant="row" />)}
            </section>
          )
        })}
      </div>
    </>
  )
}
