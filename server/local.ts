// Runs the backend on this computer. Without MONGO_URI it uses a database in memory, which is empty after each start.
import app from './app.js'

if (!process.env.MONGO_URI) {
  const { MongoMemoryServer } = await import('mongodb-memory-server-core')
  process.env.MONGO_URI = (await MongoMemoryServer.create()).getUri()
}
app.listen(5183, () => console.log('Backend on http://localhost:5183'))
