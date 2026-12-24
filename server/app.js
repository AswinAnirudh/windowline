import express from 'express'
import { ObjectId } from 'mongodb'
import { fileURLToPath } from 'node:url'
import { collisions, DAY, mondayOf } from '../shared/calendar.js'
import { HttpError, parseWindow } from './validation.js'

export function createApp(collection) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '12kb' }))
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  app.get('/api/calendar', async (req, res) => {
    const week = req.query.week ?? mondayOf()
    const from = new Date(typeof week === 'string' ? week : NaN)
    if (!Number.isFinite(+from) || mondayOf(from) !== week)
      throw new HttpError(400, 'Week must be a Monday in YYYY-MM-DD format.')
    const until = new Date(+from + 7 * DAY)
    const windows = await collection
      .find({ start: { $lt: until }, end: { $gt: from } })
      .sort({ start: 1, _id: 1 })
      .toArray()
    res.json({ week, windows, conflicts: collisions(windows, from, until) })
  })

  app.post('/api/windows', async (req, res) => {
    const record = { ...parseWindow(req.body), version: 1, cancelled: false }
    const { insertedId } = await collection.insertOne(record)
    res.status(201).json({ ...record, _id: insertedId })
  })

  async function update(req, res, changes) {
    if (!/^[a-f\d]{24}$/i.test(req.params.id))
      throw new HttpError(400, 'Invalid window ID.')
    const version = req.body?.version
    if (!Number.isSafeInteger(version) || version < 1)
      throw new HttpError(400, 'A positive version is required.')
    const _id = new ObjectId(req.params.id)
    const updated = await collection.findOneAndUpdate(
      { _id, version, cancelled: false },
      {
        $set: changes,
        $inc: { version: 1 },
      },
      { returnDocument: 'after' },
    )
    if (updated) return res.json(updated)
    if (!(await collection.findOne({ _id }, { projection: { _id: 1 } })))
      throw new HttpError(404, 'Window not found.')
    throw new HttpError(
      409,
      'This window changed. Close this dialog and reopen the latest version.',
    )
  }
  app.put('/api/windows/:id', (req, res) =>
    update(req, res, parseWindow(req.body)),
  )
  app.post('/api/windows/:id/cancel', (req, res) =>
    update(req, res, { cancelled: true }),
  )
  app.use('/api', (_req, res) =>
    res.status(404).json({ error: 'Unknown API endpoint.' }),
  )
  app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))))
  app.use((err, _req, res, _next) => {
    const status = err.status ?? 500
    if (status >= 500) console.error(err)
    res
      .status(status)
      .json({
        error:
          status >= 500
            ? 'The calendar is unavailable. Please retry.'
            : err.message,
      })
  })
  return app
}
