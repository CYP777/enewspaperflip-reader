import { useParams } from 'react-router'
import { useApi } from '../api.js'
import { categories, SITE } from '../news.js'
import { Status, Story } from '../Story.jsx'
import NotFound from './NotFound.jsx'

export default function Category() {
  const { slug } = useParams()
  const { data, error, retry } = useApi(`/articles?category=${encodeURIComponent(slug)}`)
  if (!Object.hasOwn(categories, slug)) return <NotFound />

  return (
    <>
      <title>{`ข่าว${categories[slug]} | ${SITE}`}</title>
      <h1 className="page-title">{categories[slug]}</h1>
      {data ? (
        <div className="grid">
          {data.articles.map((a) => <Story key={a.id} article={a} level="h2" />)}
          {data.articles.length === 0 && <p>ยังไม่มีข่าวในหมวดนี้</p>}
        </div>
      ) : <Status error={error} onRetry={retry} />}
    </>
  )
}
