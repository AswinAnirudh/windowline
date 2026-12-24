import { mondayOf, shiftDay } from '../shared/calendar.js'

export async function seed(collection, week = mondayOf()) {
  const rows = [
    [
      0,
      '08:00',
      '09:00',
      'Edge cache rotation',
      'Maya Patel',
      ['Edge cache'],
      'Rotate regional caches in batches and verify the hit rate after each batch.',
    ],
    [
      1,
      '13:00',
      '15:00',
      'Database engine upgrade',
      'Isha Rao',
      ['Primary database', 'API gateway'],
      'Upgrade the standby first. Verify replica health before promotion.',
    ],
    [
      1,
      '14:30',
      '16:00',
      'Gateway traffic shift',
      'Noah Kim',
      ['API gateway'],
      'Move 10% of traffic to the new pool and monitor request latency.',
    ],
    [
      2,
      '10:00',
      '11:30',
      'Queue worker rollout',
      'Alex Chen',
      ['Worker queue'],
      'Drain active jobs before replacing worker instances.',
    ],
    [
      3,
      '09:00',
      '10:00',
      'Identity key rotation',
      'Maya Patel',
      ['Identity'],
      'Publish the new signing key and verify a test sign-in.',
    ],
    [
      4,
      '16:00',
      '17:00',
      'Telemetry pipeline refresh',
      'Isha Rao',
      ['Observability'],
      'Confirm ingestion and dashboard freshness after the rollout.',
    ],
  ]
  const ops = rows.map(
    ([day, start, end, title, owner, services, notes], index) => {
      const date = shiftDay(week, day)
      const seedKey = `${week}/${index}`
      return {
        updateOne: {
          filter: { seedKey },
          update: {
            $setOnInsert: {
              seedKey,
              title,
              owner,
              services,
              notes,
              start: new Date(date + 'T' + start + ':00Z'),
              end: new Date(date + 'T' + end + ':00Z'),
              version: 1,
              cancelled: false,
            },
          },
          upsert: true,
        },
      }
    },
  )
  await collection.createIndex({ seedKey: 1 }, { unique: true, sparse: true })
  await collection.bulkWrite(ops)
}
