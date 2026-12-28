import { useEffect, useState } from 'react'

async function request(path, options) {
  let res
  try {
    res = await fetch(`/api${path}`, options)
  } catch {
    throw new Error('เชื่อมต่อไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่')
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    const error = new Error(data?.error ?? 'ระบบขัดข้อง กรุณาลองใหม่')
    error.status = res.status
    throw error
  }
  return data
}

export const get = (path, signal) => request(path, { signal })

export const post = (path, body = {}) =>
  request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

// Results are tagged with their path, so a page never shows the previous page's data.
export function useApi(path) {
  const [result, setResult] = useState({})
  const [attempt, setAttempt] = useState(0)
  const retry = () => {
    setResult({})
    setAttempt((n) => n + 1)
  }

  useEffect(() => {
    const controller = new AbortController()
    get(path, controller.signal).then(
      (data) => !controller.signal.aborted && setResult({ path, data }),
      (error) => !controller.signal.aborted && setResult({ path, error }),
    )
    return () => controller.abort()
  }, [path, attempt])

  return result.path === path ? { ...result, retry } : { retry }
}
