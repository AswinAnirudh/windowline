import { MongoClient } from 'mongodb'

export async function connect(
  uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017',
  name = process.env.MONGODB_DB || 'windowline',
) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
  try {
    await client.connect()
    const collection = client.db(name).collection('windows')
    await collection.createIndex({ start: 1, end: 1 })
    return { client, collection }
  } catch (error) {
    await client.close()
    throw error
  }
}
