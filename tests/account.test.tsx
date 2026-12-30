import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Layout from '@/components/Layout'
import type { Invoice } from '@/lib/invoice'
import AuthPage from '@/pages/AuthPage'
import EditorPage from '@/pages/EditorPage'
import InvoicesPage from '@/pages/InvoicesPage'
import { invoiceSaved, makeStore } from '@/store'
import { openAccount } from '@/store/account'
import { sampleBusiness, sampleInvoices } from '@/store/sample'

vi.mock('qrcode', () => ({ toDataURL: async () => 'data:image/png;base64,AA' }))

// A small stand-in for the backend. tests/server.test.ts tests the real one.
type Reply = { status?: number; body: unknown } | 'offline'
let replies: Record<string, Reply>
let sent: { path: string; body: any }[]
const asked = (path: string) => sent.filter((request) => request.path === path)

beforeEach(() => {
  localStorage.clear()
  window.scrollTo = () => {}
  sent = []
  replies = {}
  vi.stubGlobal('fetch', async (url: string, { method, body }: RequestInit) => {
    const path = `${method} ${url.replace('/api', '')}`
    sent.push({ path, body: body && JSON.parse(String(body)) })
    const reply = replies[path] ?? { body: { ok: true } }
    if (reply === 'offline') throw new TypeError('Failed to fetch')
    return new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 })
  })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const [cloud] = sampleInvoices('2026-12-30').map(({ sample: _, ...invoice }): Invoice => ({ ...invoice, id: 'cloud-1', customer: { ...invoice.customer, name: 'Cloud Customer' } }))
const data = (invoices: Invoice[]) => ({ body: { id: 'u1', email: 'a@example.com', business: sampleBusiness, invoices } })

function open(path: string, store = makeStore()) {
  const router = createMemoryRouter([{ element: <Layout />, children: [
    { path: '/', element: <InvoicesPage /> },
    { path: '/login', element: <AuthPage mode="login" /> },
    { path: '/invoices/:id', element: <EditorPage /> },
  ] }], { initialEntries: [path] })
  render(<Provider store={store}><RouterProvider router={router} /></Provider>)
  return { store, router, user: userEvent.setup() }
}

async function openLoggedIn(path: string) {
  localStorage.setItem('raseed-account', 'u1')
  replies['GET /data'] = data([cloud])
  const store = makeStore()
  await store.dispatch(openAccount())
  return open(path, store)
}

it('a guest never needs the server', async () => {
  const { user } = open('/')
  await user.click(screen.getAllByRole('button', { name: /^Mark .* as paid/ })[0])
  expect(sent).toEqual([])
})

it('logging in moves the guest’s own invoices, but not the examples', async () => {
  const store = makeStore()
  store.dispatch(invoiceSaved({ ...cloud, id: 'mine-1' }))
  replies['POST /auth/login'] = { body: { id: 'u1' } }
  replies['POST /import'] = { body: { skipped: [] } }
  replies['GET /data'] = data([cloud])
  const { router, user } = open('/login', store)
  await user.type(screen.getByLabelText(/^Email/), 'a@example.com')
  await user.type(screen.getByLabelText(/^Password/), 'only-for-tests')
  await user.click(screen.getByRole('button', { name: 'Log in' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  expect(asked('POST /import')[0].body.invoices.map((invoice: Invoice) => invoice.id)).toEqual(['mine-1'])
  expect(asked('POST /import')[0].body.business).toBeNull()
  expect(screen.getByText('Cloud Customer')).toBeInTheDocument()
  expect(localStorage.getItem('raseed')).toBeNull()
})

it('a wrong password is explained, and nothing is lost', async () => {
  replies['POST /auth/login'] = { status: 400, body: { message: 'The email or password is wrong.' } }
  const { store, user } = open('/login')
  await user.type(screen.getByLabelText(/^Email/), 'a@example.com')
  await user.type(screen.getByLabelText(/^Password/), 'wrong-one')
  await user.click(screen.getByRole('button', { name: 'Log in' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is wrong.')
  expect(store.getState().account.status).toBe('guest')
})

it('account invoices are sent to the server and never kept in the browser', async () => {
  const { store, user } = await openLoggedIn('/')
  await user.click(screen.getByRole('button', { name: /as paid/ }))
  await waitFor(() => expect(store.getState().invoices[0].paid).toBe(true))
  expect(asked('PUT /invoices/cloud-1')[0].body.paid).toBe(true)
  expect(localStorage.getItem('raseed')).toBeNull()
})

it('a failed save says so and keeps what was typed', async () => {
  const { store, user } = await openLoggedIn('/invoices/cloud-1')
  replies['PUT /invoices/cloud-1'] = 'offline'
  await user.type(screen.getByLabelText('Note for the customer'), ' Bye')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText(/Could not reach the server/)).toBeInTheDocument()
  expect(screen.getByLabelText('Note for the customer')).toHaveValue(`${cloud.notes} Bye`)
  expect(store.getState().invoices[0].notes).toBe(cloud.notes)

  replies['PUT /invoices/cloud-1'] = { status: 409, body: { message: 'Another invoice this year has this number.' } }
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByLabelText(/^Invoice number/)).toHaveAccessibleDescription(/Another invoice/))
})

it('an account that cannot open never shows as empty', async () => {
  localStorage.setItem('raseed-account', 'u1')
  replies['GET /data'] = 'offline'
  const store = makeStore()
  await store.dispatch(openAccount())
  const { user } = open('/', store)
  expect(screen.getByText('Your account did not open')).toBeInTheDocument()
  replies['GET /data'] = data([cloud])
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('Cloud Customer')).toBeInTheDocument()
})

it('an ended login goes back to the browser’s own invoices', async () => {
  localStorage.setItem('raseed-account', 'u1')
  replies['GET /data'] = { status: 401, body: { message: 'Your login has ended. Please log in again.' } }
  const store = makeStore()
  await store.dispatch(openAccount())
  open('/', store)
  expect(screen.getByText('Your login has ended. Please log in again.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument()
})
