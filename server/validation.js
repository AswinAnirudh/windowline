import { SERVICES } from '../shared/calendar.js'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function field(value, label, min, max) {
  if (
    typeof value !== 'string' ||
    value.trim().length < min ||
    value.trim().length > max
  ) {
    throw new HttpError(400, `${label} must be ${min}–${max} characters.`)
  }
  return value.trim()
}

function timestamp(value) {
  const date = new Date(typeof value === 'string' ? value : NaN)
  if (
    !Number.isFinite(+date) ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) ||
    date.toISOString() !== value
  ) {
    throw new HttpError(400, 'Use a valid ISO timestamp in UTC.')
  }
  return date
}

export function parseWindow(body = {}) {
  if (!body || typeof body !== 'object')
    throw new HttpError(400, 'Provide a window.')
  const title = field(body.title, 'Title', 3, 90)
  const owner = field(body.owner, 'Owner', 2, 45)
  const notes = field(body.notes ?? '', 'Notes', 0, 800)
  if (
    !Array.isArray(body.services) ||
    !body.services.length ||
    body.services.some((s) => !SERVICES.includes(s))
  ) {
    throw new HttpError(400, 'Select at least one service from the catalog.')
  }
  const start = timestamp(body.start)
  const end = timestamp(body.end)
  if (end <= start || end - start > 86_400_000)
    throw new HttpError(
      400,
      'Choose a duration greater than zero and up to 24 hours.',
    )
  return {
    title,
    owner,
    notes,
    services: [...new Set(body.services)],
    start,
    end,
  }
}
