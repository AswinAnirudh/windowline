export async function api(url, method = 'GET', data, signal) {
  const response = await fetch(url, {
    method,
    signal,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(
      result.error || 'Unable to reach the calendar. Please try again.',
    )
    error.status = response.status
    throw error
  }
  return result
}

export const format = (value, options) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(
    new Date(value),
  )
export const time = (value) =>
  format(value, { hour: '2-digit', minute: '2-digit' })
export const dayText = (value) =>
  format(value, { weekday: 'short', month: 'short', day: 'numeric' })
