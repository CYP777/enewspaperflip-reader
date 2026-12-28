export default function Status({ error, onRetry }) {
  if (!error) return <p className="loading" role="status">กำลังโหลด…</p>
  return (
    <div className="loading" role="alert">
      <p>{error.message}</p>
      <button type="button" className="button" onClick={onRetry}>ลองใหม่</button>
    </div>
  )
}
