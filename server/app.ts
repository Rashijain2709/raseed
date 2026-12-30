import express from 'express'
import { financialYear } from '../src/lib/dates.js'
import { auth, needUser } from './auth.js'
import { connect, Invoice, User, type UserDoc } from './db.js'
import { HttpError, sendError } from './errors.js'
import * as schemas from './schemas.js'

const MOST_INVOICES = 2000

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1) // Vercel passes on the visitor's address
app.use(express.json({ limit: '4mb' }))
app.use('/api', async (req, res, next) => {
  req.body ??= {}
  res.set('Cache-Control', 'no-store')
  await connect()
  next()
})

app.get('/api/health', (_req, res) => { res.json({ ok: true }) })
app.use('/api/auth', auth)

// Everything below belongs to one person. Every search includes their id.
const mine = express.Router()
mine.use(needUser)

const toDocument = (user: UserDoc, data: ReturnType<typeof schemas.invoice.parse>) =>
  ({ user: user._id, id: data.id, year: financialYear(data.date), key: data.number.toLowerCase(), data })

async function checkRoom(user: UserDoc, more: number) {
  if (await Invoice.countDocuments({ user: user._id }) + more > MOST_INVOICES) throw new HttpError(400, `An account can hold ${MOST_INVOICES} invoices.`)
}

mine.get('/data', async (_req, res) => {
  const user = res.locals.user as UserDoc
  const invoices = await Invoice.find({ user: user._id }).lean()
  res.json({ id: user.id, email: user.email, business: user.business, invoices: invoices.map(({ data }) => data) })
})

mine.put('/business', async (req, res) => {
  const user = res.locals.user as UserDoc
  await User.updateOne({ _id: user._id }, { business: schemas.business.parse(req.body) })
  res.json({ ok: true })
})

mine.put('/invoices/:id', async (req, res) => {
  const user = res.locals.user as UserDoc
  const data = schemas.invoice.parse({ ...req.body, id: req.params.id })
  const filter = { user: user._id, id: data.id }
  if (!await Invoice.exists(filter)) await checkRoom(user, 1)
  try {
    await Invoice.replaceOne(filter, toDocument(user, data), { upsert: true })
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, 'Another invoice this year has this number.')
    throw error
  }
  res.json({ ok: true })
})

mine.delete('/invoices/:id', async (req, res) => {
  await Invoice.deleteOne({ user: (res.locals.user as UserDoc)._id, id: req.params.id })
  res.json({ ok: true })
})

/** Copies invoices made before logging in. Answers with those whose number the account already uses. */
mine.post('/import', async (req, res) => {
  const user = res.locals.user as UserDoc
  const { business, invoices } = schemas.imported.parse(req.body)
  await checkRoom(user, invoices.length)
  if (invoices.length) {
    await Invoice.insertMany(invoices.map((data) => toDocument(user, data)), { ordered: false }).catch((error) => {
      if (error.code !== 11000) throw error
    })
  }
  if (business && !user.business) await User.updateOne({ _id: user._id }, { business })
  const saved = new Set(await Invoice.distinct('id', { user: user._id }))
  res.json({ skipped: invoices.filter(({ id }) => !saved.has(id)).map(({ id }) => id) })
})

app.use('/api', mine)
app.use('/api', () => { throw new HttpError(404, 'Not found') })
app.use(sendError)

export default app
