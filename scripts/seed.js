import { connect } from '../server/db.js'
import { seed } from './fixtures.js'
const { client, collection } = await connect()
try {
  await seed(collection)
  console.log('Sample windows are ready.')
} finally {
  await client.close()
}
