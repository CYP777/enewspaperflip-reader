import { Link, useParams } from 'react-router'
import { useApi } from '../../lib/api.js'
import { categories, SITE } from '../../lib/news.js'
import Paywall from '../../components/Paywall.jsx'
import Status from '../../components/Status.jsx'
import { Meta, MostRead, Story } from '../../components/Story.jsx'
import NotFound from '../NotFound.jsx'

export default function Article() {
  const { id } = useParams()
  const { data, error, retry } = useApi(`/articles/${encodeURIComponent(id)}`)
  const list = useApi('/articles').data?.articles
  if (error?.status === 404) return <NotFound />
  if (!data) return <Status error={error} onRetry={retry} />

  const { article } = data
  const related = list?.filter((a) => a.category === article.category && a.id !== article.id)

  return (
    <div className="reader">
      <title>{`${article.title} | ${SITE}`}</title>
      <article className="full">
        <Link className="kicker" to={`/category/${article.category}`}>
          {categories[article.category]}
        </Link>
        <h1>{article.title}</h1>
        <Meta article={article} />
        <img src={article.image} alt={article.imageAlt} width="1280" height="720" />
        <p className="standfirst">{article.summary}</p>
        <div className={article.locked ? 'body fade' : 'body'}>
          {article.body.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
        </div>
        {article.locked && <Paywall>ปลดล็อกข่าวเฉพาะสมาชิกทุกเรื่อง</Paywall>}
      </article>
      <aside>
        {list && <MostRead articles={list} />}
        {related?.length > 0 && (
          <section className="related">
            <h2>ข่าวที่เกี่ยวข้อง</h2>
            {related.slice(0, 3).map((a) => <Story key={a.id} article={a} variant="row" />)}
          </section>
        )}
      </aside>
    </div>
  )
}
