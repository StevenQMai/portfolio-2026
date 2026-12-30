// Fixed Atlanta station. No visitor coordinates or API key required.
const station = 'https://api.weather.gov/stations/KATL/observations/latest'
const interval = 15 * 60 * 1000
const maxAge = 2 * 60 * 60 * 1000
const cacheKey = 'atlanta-observation'

function conditions(observation) {
  const text = [observation.textDescription, observation.icon,
    ...(observation.presentWeather || []).map(item => item.weather)].join(' ')
  const storm = /thunder|tsra|tstorm|lightning/i.test(text)
  const snow = /snow|flurr|sleet|ice pellets/i.test(text)
  const rain = /rain|drizzle|shower/i.test(text)
  const clouds = /overcast|cloudy|fog|mist|bkn|ovc/i.test(text)
  return {
    timestamp: Date.parse(observation.timestamp),
    type: snow ? 'snow' : storm ? 'storm' : rain ? 'rain' : clouds ? 'clouds' : 'clear',
    heavy: /heavy|overcast|ovc/i.test(text)
  }
}

export function watchWeather(update) {
  let cached
  try { cached = JSON.parse(sessionStorage.getItem(cacheKey)) } catch { /* Private browsing */ }
  let loading = false
  function display() {
    const fresh = Math.abs(Date.now() - cached?.timestamp) < maxAge
    update(fresh ? cached : { type: 'clear' })
  }
  async function refresh() {
    if (document.hidden || loading) return
    display()
    if (Math.abs(Date.now() - cached?.checked) < interval) return
    loading = true
    const request = new AbortController()
    const timeout = setTimeout(() => request.abort(), 8000)
    try {
      const response = await fetch(station, { signal: request.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      if (!response.ok) return
      const report = conditions((await response.json()).properties)
      if (!Number.isFinite(report.timestamp)) return
      cached = { ...report, checked: Date.now() }
      display()
      try { sessionStorage.setItem(cacheKey, JSON.stringify(cached)) } catch { /* In memory only */ }
    } catch {
      // Offline or the station is unavailable. Keep the last recent reading.
    } finally {
      clearTimeout(timeout)
      loading = false
    }
  }
  document.addEventListener('visibilitychange', refresh)
  setInterval(refresh, interval)
  refresh()
}
