import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { connect } from '../server/db.js'
import { serve } from '../server/index.js'
import { seed } from './fixtures.js'

const dbPath = path.resolve('.local/demo-db')
await mkdir(dbPath, { recursive: true })
const mongo = await MongoMemoryServer.create({
  instance: { dbPath, storageEngine: 'wiredTiger' },
})
try {
  const { client, collection } = await connect(
    mongo.getUri(),
    'windowline_demo',
  )
  await seed(collection)
  const server = await serve(collection)
  async function shutdown() {
    server.close()
    await client.close()
    await mongo.stop({ doCleanup: false })
    process.exit(0)
  }
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, shutdown)
} catch (error) {
  await mongo.stop({ doCleanup: false })
  throw error
}
