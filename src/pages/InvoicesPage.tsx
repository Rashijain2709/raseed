import { useState } from 'react'
import { Link } from 'react-router'
import { daysBetween, showDate, today } from '@/lib/dates'
import { getStatus, getTotals, type Status } from '@/lib/invoice'
import { rupees } from '@/lib/money'
import { samplesRemoved, useApp, useAppDispatch } from '@/store'
import { orNotice, saveInvoice } from '@/store/account'

const FILTERS: [Status | 'all', string][] = [['all', 'All'], ['unpaid', 'Unpaid'], ['overdue', 'Overdue'], ['paid', 'Paid']]
const STATUS_STYLE: Record<Status, string> = { paid: 'text-paid', unpaid: 'text-ink', overdue: 'text-late' }

export default function InvoicesPage() {
  const { invoices, sampleBusiness } = useApp((state) => state)
  const dispatch = useAppDispatch()
  const [filter, setFilter] = useState<Status | 'all'>('all')
  const [search, setSearch] = useState('')

  const now = today()
  const rows = invoices.map((invoice) => ({ invoice, total: getTotals(invoice).total, status: getStatus(invoice, now) }))
  const sum = (status: Status[]) => rows.filter((row) => status.includes(row.status)).reduce((total, row) => total + row.total, 0)
  const words = search.toLowerCase().split(/\s+/)
  const shown = rows
    .filter(({ invoice, status }) => (filter === 'all' || status === filter) && words.every((word) => `${invoice.number} ${invoice.customer.name}`.toLowerCase().includes(word)))
    .sort((a, b) => b.invoice.date.localeCompare(a.invoice.date) || b.invoice.number.localeCompare(a.invoice.number))

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1>Invoices</h1>
        <Link to="/invoices/new" className="btn-main">New invoice</Link>
      </div>

      {(sampleBusiness || invoices.some((invoice) => invoice.sample)) && (
        <p className="mb-5 flex flex-wrap items-center gap-x-4 rounded-lg border border-line bg-white px-4 py-2.5">
          These are example invoices, so you can try everything.
          <button type="button" className="text-btn" onClick={() => dispatch(samplesRemoved())}>Remove examples</button>
        </p>
      )}

      {invoices.length === 0 ? (
        <div className="panel py-14 text-center">
          <h2>No invoices yet</h2>
          <p className="mt-1 mb-5 text-soft">Your first invoice takes about two minutes.</p>
          <Link to="/invoices/new" className="btn-main">Make an invoice</Link>
        </div>
      ) : (
        <>
          <dl className="mb-6 flex flex-wrap gap-x-12 gap-y-3">
            <div><dt className="text-soft">To collect</dt><dd className="text-4xl leading-tight font-bold">{rupees(sum(['unpaid', 'overdue']))}</dd></div>
            <div><dt className="text-soft">Of this, overdue</dt><dd className="text-4xl leading-tight font-bold text-late">{rupees(sum(['overdue']))}</dd></div>
          </dl>

          <div className="panel p-0 sm:p-0">
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-3 sm:px-5">
              <div role="group" aria-label="Show" className="mr-auto flex">
                {FILTERS.map(([key, name]) => (
                  <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className="min-h-10 rounded-md px-3 font-semibold text-soft hover:text-ink aria-pressed:bg-paper aria-pressed:text-ink">{name}</button>
                ))}
              </div>
              <input type="search" aria-label="Search invoices" placeholder="Search customer or number" value={search} onChange={(event) => setSearch(event.target.value)} className="field mt-0 sm:w-72" />
            </div>
            <ul>
              {shown.map(({ invoice, total, status }) => (
                <li key={invoice.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-b border-line px-4 py-3 last:border-0 hover:bg-paper/50 sm:px-5 md:grid-cols-[1fr_10rem_11rem_9rem]">
                  <div className="min-w-0">
                    <Link to={`/invoices/${invoice.id}`} className="font-semibold underline-offset-3 hover:underline">{invoice.customer.name}</Link>
                    <p className="text-sm text-soft">{invoice.number}, {showDate(invoice.date, true)}</p>
                  </div>
                  <p className="text-right text-lg font-bold tabular-nums">{rupees(total)}</p>
                  <p className={`font-semibold md:pl-6 ${STATUS_STYLE[status]}`}>
                    {status === 'paid' ? 'Paid' : status === 'overdue' ? `${daysBetween(invoice.due, now)} ${daysBetween(invoice.due, now) === 1 ? 'day' : 'days'} late` : invoice.due ? `Due ${showDate(invoice.due)}` : 'Unpaid'}
                  </p>
                  <button type="button" aria-label={`Mark ${invoice.number} as ${invoice.paid ? 'unpaid' : 'paid'}`} onClick={() => dispatch(orNotice(saveInvoice({ ...invoice, paid: !invoice.paid })))} className="text-btn text-right">
                    {invoice.paid ? 'Mark unpaid' : 'Mark paid'}
                  </button>
                </li>
              ))}
              {shown.length === 0 && <li className="px-5 py-10 text-center text-soft">No invoice matches. Try a different filter or search.</li>}
            </ul>
          </div>
        </>
      )}
    </>
  )
}
