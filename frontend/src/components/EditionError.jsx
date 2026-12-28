import Paywall from './Paywall.jsx'
import Status from './Status.jsx'

// Failed edition requests: visitors without access see the paywall, others can retry.
export default function EditionError({ error, onRetry }) {
  return error?.status === 401 || error?.status === 403
    ? <Paywall>เปิดอ่านหนังสือพิมพ์ฉบับเต็มได้ทุกวัน</Paywall>
    : <Status error={error} onRetry={onRetry} />
}
