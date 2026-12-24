export const SERVICES = [
  'API gateway',
  'Primary database',
  'Worker queue',
  'Identity',
  'Edge cache',
  'Observability',
]
export const DAY = 86_400_000

export function mondayOf(value = new Date()) {
  const date = new Date(value)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

export function shiftDay(day, count) {
  return new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10)
}

export function collisions(windows, from, until) {
  const active = windows
    .filter((w) => !w.cancelled)
    .sort((a, b) => a.start - b.start)
  const result = []
  for (let i = 0; i < active.length; i++) {
    const first = active[i]
    for (let j = i + 1; j < active.length; j++) {
      const second = active[j]
      if (second.start >= first.end) break
      const shared = first.services.filter((service) =>
        second.services.includes(service),
      )
      const end = first.end < second.end ? first.end : second.end
      if (shared.length && end > from && second.start < until) {
        result.push({
          first: first._id,
          second: second._id,
          services: shared,
          start: second.start,
          end,
        })
      }
    }
  }
  return result
}
