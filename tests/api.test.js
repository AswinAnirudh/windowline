import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { createApp } from '../server/app.js'
import { connect } from '../server/db.js'
import { seed } from '../scripts/fixtures.js'

let mongo, db, server, base
const week = '2026-12-21'
const sample = {
  title: 'Change test',
  owner: 'Platform team',
  services: ['API gateway'],
  start: week + 'T12:00:00.000Z',
  end: week + 'T13:00:00.000Z',
}
before(async () => {
  mongo = await MongoMemoryServer.create()
  db = await connect(mongo.getUri(), 'windowline_test')
  server = createApp(db.collection).listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = 'http://127.0.0.1:' + server.address().port + '/api'
})
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve))
  await db?.client.close()
  await mongo?.stop()
})
beforeEach(async () => {
  await db.collection.deleteMany({})
})
async function call(path, method = 'GET', data) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  return { status: res.status, body: await res.json() }
}
const create = (overrides) =>
  call('/windows', 'POST', { ...sample, ...overrides })
const calendar = () => call('/calendar?week=' + week)

test('seed is repeatable and reports the exact shared-service intersection', async () => {
  await seed(db.collection, week)
  await seed(db.collection, week)
  const { body } = await calendar()
  assert.equal(body.windows.length, 6)
  assert.equal(body.conflicts.length, 1)
  assert.deepEqual(body.conflicts[0].services, ['API gateway'])
  assert.equal(body.conflicts[0].start, '2026-12-22T14:30:00.000Z')
  assert.equal(body.conflicts[0].end, '2026-12-22T15:00:00.000Z')
})
test('create, reschedule and cancel update persisted data and derived conflicts', async () => {
  const a = await create()
  assert.equal(a.status, 201)
  const b = await create({ title: 'Another change' })
  assert.equal((await calendar()).body.conflicts.length, 1)
  const path = '/windows/' + b.body._id
  const moved = await call(path, 'PUT', {
    ...sample,
    start: sample.end,
    end: week + 'T14:00:00.000Z',
    version: 1,
  })
  assert.equal(moved.status, 200)
  assert.equal(moved.body.version, 2)
  assert.equal((await calendar()).body.conflicts.length, 0)
  assert.equal((await call(path, 'PUT', { ...sample, version: 2 })).status, 200)
  assert.equal(
    (await call(path + '/cancel', 'POST', { version: 3 })).status,
    200,
  )
  const final = (await calendar()).body
  assert.equal(final.windows.filter((w) => w.cancelled).length, 1)
  assert.equal(final.conflicts.length, 0)
  assert.equal((await db.collection.findOne({ cancelled: true })).version, 4)
})
test('two writers on the same version cannot overwrite each other', async () => {
  const { body } = await create()
  const results = await Promise.all(
    ['Owner one', 'Owner two'].map((owner) =>
      call('/windows/' + body._id, 'PUT', { ...sample, owner, version: 1 }),
    ),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  assert.equal((await db.collection.findOne({})).version, 2)
})

test('an edit cannot change a cancelled window even with its latest version', async () => {
  const { body: window } = await create()
  const path = '/windows/' + window._id
  const cancelled = await call(path + '/cancel', 'POST', { version: window.version })
  assert.equal(cancelled.status, 200)
  const version = cancelled.body.version
  const edit = await call(path, 'PUT', { ...sample, owner: 'Another owner', version })
  assert.equal(edit.status, 409)
  const saved = await db.collection.findOne({ title: sample.title })
  assert.equal(saved.cancelled, true)
  assert.equal(saved.owner, sample.owner)
  assert.equal(saved.version, version)
})
test('week boundaries include carry-over windows and exclude prior conflicts', async () => {
  await create({
    start: '2026-12-20T22:00:00.000Z',
    end: week + 'T00:30:00.000Z',
  })
  await create({
    start: '2026-12-20T23:00:00.000Z',
    end: week + 'T00:00:00.000Z',
  })
  await create({
    start: week + 'T00:00:00.000Z',
    end: week + 'T01:00:00.000Z',
    services: ['Identity'],
  })
  const { body } = await calendar()
  assert.equal(body.windows.length, 2)
  assert.deepEqual(body.conflicts, [])
})
test('invalid fields, dates, ranges, identifiers and stale updates return JSON errors', async () => {
  for (const bad of [
    { title: ' ' },
    { owner: 4 },
    { notes: 'x'.repeat(801) },
    { start: '2026-02-30T10:00:00.000Z' },
    { end: sample.start },
    { end: '2027-01-01T13:00:00.000Z' },
    { services: [] },
    { services: ['Unknown'] },
  ]) {
    const res = await create(bad)
    assert.equal(res.status, 400)
    assert.equal(typeof res.body.error, 'string')
  }
  assert.equal((await call('/calendar?week=2026-12-22')).status, 400)
  assert.equal(
    (await call('/windows/bad/cancel', 'POST', { version: 1 })).status,
    400,
  )
  assert.equal(
    (
      await call('/windows/0123456789abcdef01234567/cancel', 'POST', {
        version: 1,
      })
    ).status,
    404,
  )
  const { body } = await create()
  assert.equal(
    (await call('/windows/' + body._id + '/cancel', 'POST', { version: 2 }))
      .status,
    409,
  )
  assert.equal(await db.collection.countDocuments(), 1)
})
