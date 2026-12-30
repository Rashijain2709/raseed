// @vitest-environment node
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { EMPTY_BUSINESS, type Invoice } from '@/lib/invoice'
import { sampleInvoices } from '@/store/sample'
import app from '../server/app.js'
import { Attempt, connect, Session, User } from '../server/db.js'

let database: MongoMemoryServer
beforeAll(async () => {
  database = await MongoMemoryServer.create()
  process.env.MONGO_URI = database.getUri()
  await connect()
}, 60_000)
afterAll(async () => {
  await mongoose.disconnect()
  await database.stop()
})

const password = 'only-for-tests'
const [first, second] = sampleInvoices('2026-12-30')
let count = 0

async function newUser() {
  await Attempt.deleteMany()
  const email = `person${++count}@example.com`
  const agent = request.agent(app)
  await agent.post('/api/auth/signup').send({ email, password }).expect(201)
  const put = (invoice: Invoice) => agent.put(`/api/invoices/${invoice.id}`).send(invoice)
  const read = async () => (await agent.get('/api/data').expect(200)).body
  return { agent, email, put, read }
}

describe('accounts', () => {
  it('sign up, log out and log in again', async () => {
    const { agent, email, read } = await newUser()
    expect(await read()).toMatchObject({ email, business: null, invoices: [] })
    await agent.post('/api/auth/logout').expect(200)
    await agent.get('/api/data').expect(401)
    await agent.post('/api/auth/login').send({ email: email.toUpperCase(), password }).expect(200)
    await agent.get('/api/data').expect(200)
  })
  it('never keep the password or the cookie as it is', async () => {
    const { email } = await newUser()
    const answer = await request(app).post('/api/auth/login').send({ email, password })
    const cookie = answer.headers['set-cookie'][0]
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/SameSite=Lax/)
    expect(JSON.stringify(answer.body)).not.toContain('password')
    expect((await User.findOne({ email }))!.password).toMatch(/^\$2/)
    expect(await Session.exists({ _id: cookie.split(/[=;]/)[1] })).toBeNull()
  })
  it('refuse a weak password, a bad email and a repeated email', async () => {
    const { email } = await newUser()
    const signUp = (body: object) => request(app).post('/api/auth/signup').send(body)
    expect((await signUp({ email: 'a@example.com', password: 'short' })).body).toEqual({ message: 'Use at least 8 characters.', field: 'password' })
    expect((await signUp({ email: 'nobody', password })).body.field).toBe('email')
    await signUp({ email, password }).expect(409)
  })
  it('refuse database commands in place of text', async () => {
    await newUser()
    await request(app).post('/api/auth/login').send({ email: { $ne: null }, password: { $ne: null } }).expect(400)
  })
  it('stop someone who keeps guessing', async () => {
    const { email } = await newUser()
    const guess = () => request(app).post('/api/auth/login').send({ email, password: 'wrong' })
    for (let i = 0; i < 10; i++) await guess().expect(400)
    await guess().expect(429)
  })
  it('end when the session is too old', async () => {
    const { agent } = await newUser()
    await Session.updateMany({}, { expires: new Date(Date.now() - 1000) })
    await agent.get('/api/data').expect(401)
  })
  it('are deleted with everything in them, but only with the password', async () => {
    const { agent, email, put } = await newUser()
    await put(first).expect(200)
    await agent.post('/api/auth/delete').send({ password: 'wrong' }).expect(400)
    await agent.post('/api/auth/delete').send({ password }).expect(200)
    expect(await User.exists({ email })).toBeNull()
    await agent.get('/api/data').expect(401)
  })
})

describe('invoices', () => {
  it('need a login', async () => {
    await request(app).put('/api/invoices/a').send(first).expect(401)
    await request(app).delete('/api/invoices/a').expect(401)
    await request(app).put('/api/business').send(EMPTY_BUSINESS).expect(401)
    await request(app).post('/api/import').send({ business: null, invoices: [] }).expect(401)
  })
  it('are saved, changed and deleted', async () => {
    const { agent, put, read } = await newUser()
    await put(first).expect(200)
    await put({ ...first, paid: true }).expect(200)
    const { invoices } = await read()
    expect(invoices).toHaveLength(1)
    const { sample: _, ...expected } = first
    expect(invoices[0]).toEqual({ ...expected, paid: true })
    await agent.delete(`/api/invoices/${first.id}`).expect(200)
    expect((await read()).invoices).toEqual([])
  })
  it('cannot be read, changed or deleted by someone else', async () => {
    const one = await newUser()
    const two = await newUser()
    await one.put(first).expect(200)
    await two.put({ ...first, notes: 'Changed by a stranger' }).expect(200) // makes their own copy
    await two.agent.delete(`/api/invoices/${first.id}`).expect(200)
    expect((await two.read()).invoices).toEqual([])
    expect((await one.read()).invoices[0].notes).toBe(first.notes)
  })
  it('cannot share a number, even when saved at the same moment', async () => {
    const { put, read } = await newUser()
    const answers = await Promise.all(['x', 'y', 'z'].map((id) => put({ ...first, id })))
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409, 409])
    await put({ ...first, id: 'next', date: '2027-05-01', due: '' }).expect(200)
    expect((await read()).invoices).toHaveLength(2)
  })
  it('are refused when they are not real', async () => {
    const { put } = await newUser()
    await put({ ...first, number: '<script>' }).expect(400)
    await put({ ...first, notes: 'a'.repeat(301) }).expect(400)
    await put({ ...first, lines: [] }).expect(400)
  })
})

describe('copying from the browser', () => {
  it('adds what is new and names what it could not add', async () => {
    const { agent, put, read } = await newUser()
    await put(first).expect(200)
    const business = { ...EMPTY_BUSINESS, name: 'My shop' }
    const body = { business, invoices: [{ ...first, id: 'same-number' }, second] }
    expect((await agent.post('/api/import').send(body).expect(200)).body).toEqual({ skipped: ['same-number'] })
    expect((await agent.post('/api/import').send({ business: { ...business, name: 'Other' }, invoices: [second] })).body).toEqual({ skipped: [] })
    const data = await read()
    expect(data.invoices).toHaveLength(2)
    expect(data.business.name).toBe('My shop')
  })
})
