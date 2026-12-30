import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Router, type CookieOptions, type NextFunction, type Request, type Response } from 'express'
import { Attempt, Invoice, Session, User, type UserDoc } from './db.js'
import { HttpError } from './errors.js'
import * as schemas from './schemas.js'

const COOKIE = 'session'
const DAYS_30 = 30 * 24 * 60 * 60 * 1000
const MINUTES_15 = 15 * 60 * 1000

// Page scripts cannot read this cookie, and other sites cannot send it with a change.
const cookie: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: Boolean(process.env.VERCEL), path: '/api' }
const hash = (value: string) => createHash('sha256').update(value).digest('hex')

function readToken(req: Request): string | undefined {
  const pair = (req.headers.cookie ?? '').split(/; */).find((part) => part.startsWith(`${COOKIE}=`))
  return pair?.slice(COOKIE.length + 1)
}

/** Lets a request in only with a live session, and says whose it is. */
export async function needUser(req: Request, res: Response, next: NextFunction) {
  const token = readToken(req)
  const session = token && await Session.findOne({ _id: hash(token), expires: { $gt: new Date() } })
  const user = session && await User.findById(session.user)
  if (!user) throw new HttpError(401, 'Your login has ended. Please log in again.')
  res.locals.user = user
  next()
}

async function openSession(res: Response, user: UserDoc) {
  const token = randomBytes(32).toString('base64url')
  await Session.create({ _id: hash(token), user: user._id, expires: new Date(Date.now() + DAYS_30) })
  res.cookie(COOKIE, token, { ...cookie, maxAge: DAYS_30 })
}

/** Counts tries in the database, because each serverless function has its own memory. */
async function limit(key: string, most: number) {
  const now = new Date()
  const id = hash(key)
  await Attempt.deleteOne({ _id: id, expires: { $lte: now } })
  const attempt = await Attempt.findOneAndUpdate(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expires: new Date(now.getTime() + MINUTES_15) } },
    { upsert: true, returnDocument: 'after' },
  )
  if (attempt.count > most) throw new HttpError(429, 'Too many tries. Please wait 15 minutes.')
}

// Compared when the email is unknown, so both answers take the same time.
const NOBODY = bcrypt.hashSync(randomBytes(16).toString('hex'), 10)

export const auth = Router()

auth.post('/signup', async (req, res) => {
  const { email, password } = schemas.signup.parse(req.body)
  await limit(`signup ${req.ip}`, 10)
  if (await User.exists({ email })) throw new HttpError(409, 'This email already has an account. Log in instead.')
  const user = await User.create({ email, password: await bcrypt.hash(password, 10) })
  await openSession(res, user)
  res.status(201).json({ id: user.id, email })
})

auth.post('/login', async (req, res) => {
  const { email, password } = schemas.login.parse(req.body)
  await limit(`login ${req.ip}`, 50)
  await limit(`login ${req.ip} ${email}`, 10)
  const user = await User.findOne({ email })
  const right = await bcrypt.compare(password, user?.password ?? NOBODY)
  if (!user || !right) throw new HttpError(400, 'The email or password is wrong.')
  await openSession(res, user)
  res.json({ id: user.id, email })
})

auth.post('/logout', async (req, res) => {
  const token = readToken(req)
  if (token) await Session.deleteOne({ _id: hash(token) })
  res.clearCookie(COOKIE, cookie).json({ ok: true })
})

auth.post('/delete', needUser, async (req, res) => {
  const user = res.locals.user as UserDoc
  await limit(`delete ${user.id}`, 10)
  const password = String(req.body.password ?? '').slice(0, 200)
  if (!await bcrypt.compare(password, user.password)) throw new HttpError(400, 'The password is wrong.')
  await Invoice.deleteMany({ user: user._id })
  await Session.deleteMany({ user: user._id })
  await User.deleteOne({ _id: user._id })
  res.clearCookie(COOKIE, cookie).json({ ok: true })
})
