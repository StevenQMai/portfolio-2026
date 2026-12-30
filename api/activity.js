// Keep GitHub requests out of the page and share one cached calendar across visits.
export function calendar(html) {
  const days = [...html.matchAll(/data-date="([0-9-]+)"[^>]*data-level="([0-4])"/g)]
    .map(([,date,level]) => ({ date, level })).sort((a,b) => a.date.localeCompare(b.date))
  if (days.length < 140) throw new Error('Incomplete contribution calendar')
  const first = days.findIndex((day,i) => i >= days.length - 371 && new Date(day.date).getUTCDay() === 0)
  return { end: days.at(-1).date, levels: days.slice(first).map(day => day.level).join('') }
}

export default async function activity(req, res) {
  try {
    const response = await fetch('https://github.com/users/StevenQMai/contributions', { signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error()
    const data = calendar(await response.text())
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400')
    res.json(data)
  } catch {
    res.status(503).end()
  }
}
