export const SITE = 'พลิกข่าว'

export const categories = {
  politics: 'การเมือง',
  economy: 'เศรษฐกิจ',
  society: 'สังคม',
  sport: 'กีฬา',
  entertainment: 'บันเทิง',
  tech: 'เทคโนโลยี',
}

const format = (options) => {
  const formatter = new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', ...options })
  return (value) => formatter.format(value)
}
export const formatDate = format({ dateStyle: 'long' })
export const formatShortDate = format({ dateStyle: 'medium' })
export const formatMonth = (day) => format({ month: 'long', year: 'numeric' })(new Date(day))
export const formatToday = format({ dateStyle: 'full' })
export const formatDateTime = format({ dateStyle: 'medium', timeStyle: 'short' })

// Daily editions are addressed by their Bangkok date, YYYY-MM-DD.
export const todaySlug = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(Date.now())

export const mostRead = (articles) => articles.toSorted((a, b) => b.views - a.views).slice(0, 5)
