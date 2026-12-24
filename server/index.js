import { connect } from './db.js'
import { createApp } from './app.js'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'

export async function serve(collection) {
  const server = createApp(collection).listen(
    Number(process.env.PORT || 4100),
    process.env.HOST || '127.0.0.1',
  )
  await once(server, 'listening')
  console.log(
    `Windowline is ready at http://${server.address().address}:${server.address().port}`,
  )
  return server
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { client, collection } = await connect()
  await serve(collection)
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, async () => {
      await client.close()
      process.exit(0)
    })
}
