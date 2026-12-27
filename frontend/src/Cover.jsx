// The small signed thumbnail shows until the sharp cover loads, and stays if there is none.
export default function Cover({ edition, size = 'large' }) {
  const loading = size === 'small' ? 'lazy' : 'eager'
  return (
    <span className="cover">
      <img src={edition.cover} alt="" loading={loading} referrerPolicy="no-referrer" />
      <img src={`/api/editions/${edition.slug}/cover?size=${size}`} alt="" loading={loading} />
    </span>
  )
}
