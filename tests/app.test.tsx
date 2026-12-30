import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import { monthCsv, monthTax } from '@/lib/tax'
import BusinessPage from '@/pages/BusinessPage'
import EditorPage from '@/pages/EditorPage'
import InvoicesPage from '@/pages/InvoicesPage'
import { deleteUndone, invoiceDeleted, makeStore, samplesRemoved } from '@/store'
import { sampleInvoices } from '@/store/sample'

vi.mock('qrcode', () => ({ toDataURL: async () => 'data:image/png;base64,AA' }))

function open(path: string, store = makeStore()) {
  const router = createMemoryRouter([
    { path: '/', element: <InvoicesPage /> },
    { path: '/invoices/:id', element: <EditorPage /> },
    { path: '/business', element: <BusinessPage /> },
  ], { initialEntries: [path] })
  render(<Provider store={store}><RouterProvider router={router} /></Provider>)
  return { store, router, user: userEvent.setup() }
}

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('making an invoice', () => {
  it('shows what is missing, then saves', async () => {
    const { store, router, user } = open('/invoices/new')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Enter what you sold.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText(/^Name/)).toHaveFocus())
    expect(store.getState().invoices).toHaveLength(5)

    await user.type(screen.getByLabelText(/^Name/), 'New Buyer')
    await user.type(screen.getByLabelText(/^Address/), 'Nashik')
    await user.type(screen.getByLabelText(/What you sold/), 'Poster')
    await user.type(screen.getByLabelText(/HSN or SAC/), '4911')
    await user.type(screen.getByLabelText(/Price of one/), '100')
    expect(within(screen.getByRole('article')).getByText('₹118.00')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const saved = store.getState().invoices[0]
    expect(saved.customer.name).toBe('New Buyer')
    await waitFor(() => expect(router.state.location.pathname).toBe(`/invoices/${saved.id}`))
    expect(screen.getByText('Saved')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('raseed')!).invoices).toHaveLength(6)
  })

  it('changes to IGST when the customer is in another state', async () => {
    const { user } = open('/invoices/sample-2')
    const sheet = within(screen.getByRole('article'))
    expect(sheet.getByText('CGST')).toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'State' }))
    await user.keyboard('gujar{Enter}')
    expect(sheet.queryByText('CGST')).not.toBeInTheDocument()
    expect(sheet.getByText('IGST')).toBeInTheDocument()
  })

  it('asks before leaving with unsaved changes', async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
    const { router, user } = open('/invoices/sample-2')
    await user.type(screen.getByLabelText('Note for the customer'), '!')
    await user.click(screen.getByRole('link', { name: 'All invoices' }))
    expect(screen.getByText('Leave without saving?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Leave' }))
    expect(router.state.location.pathname).toBe('/')
  })

  it('asks for the business details first when there are none', () => {
    const store = makeStore()
    store.dispatch(samplesRemoved())
    open('/invoices/new', store)
    expect(screen.getByRole('button', { name: 'Save and make an invoice' })).toBeInTheDocument()
  })
})

describe('the list', () => {
  it('filters, searches and marks as paid', async () => {
    const { store, user } = open('/')
    await user.click(screen.getByRole('button', { name: 'Overdue' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /^Mark .* as paid/ }))
    expect(screen.getByText(/No invoice matches/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'All' }))
    await user.type(screen.getByRole('searchbox'), 'test')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(store.getState().invoices.filter((invoice) => invoice.paid)).toHaveLength(3)
  })
})

describe('saved data', () => {
  it('puts a deleted invoice back in its place', () => {
    const store = makeStore()
    const before = store.getState().invoices
    store.dispatch(invoiceDeleted(before[2].id))
    expect(store.getState().invoices).toHaveLength(4)
    store.dispatch(deleteUndone())
    expect(store.getState().invoices).toEqual(before)
  })
  it('starts with examples when storage is damaged', () => {
    localStorage.setItem('raseed', '{oops')
    expect(makeStore().getState().invoices).toHaveLength(5)
  })
})

describe('tax for a month', () => {
  const list = sampleInvoices('2026-12-30')
  it('adds up each rate', () => {
    const { count, rows, sum } = monthTax(list, '2026-12')
    expect(count).toBe(3)
    expect(rows.map((row) => row.rate)).toEqual([0, 5, 18])
    expect(sum.taxable).toBe(rows.reduce((total, row) => total + row.taxable, 0))
  })
  it('makes a CSV that a spreadsheet cannot run as a formula', () => {
    const risky = [{ ...list[0], customer: { ...list[0].customer, name: '=1+1 "x"' } }]
    expect(monthCsv(risky, '2026-12')).toContain(`"'=1+1 ""x"""`)
  })
})
