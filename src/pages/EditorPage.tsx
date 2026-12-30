import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useBlocker, useLocation, useNavigate, useParams } from 'react-router'
import Confirm from '@/components/Confirm'
import DatePicker from '@/components/DatePicker'
import Field, { ErrorText, focusFirstError, Label } from '@/components/Field'
import LineEditor from '@/components/LineEditor'
import PartyFields from '@/components/PartyFields'
import Select from '@/components/Select'
import Sheet from '@/components/Sheet'
import { ApiError, messageOf } from '@/lib/api'
import { addDays, today } from '@/lib/dates'
import { download } from '@/lib/download'
import { checkInvoice, emptyLine, nextNumber, type Errors, type Invoice, type Line } from '@/lib/invoice'
import { useApp, useAppDispatch } from '@/store'
import { deleteInvoice, orNotice, saveInvoice } from '@/store/account'
import NotFound from './NotFound'

export default function EditorPage() {
  const { id } = useParams()
  const { invoices, business } = useApp((state) => state)

  if (id === 'new') {
    if (!business.name) return <Navigate to="/business?first" replace />
    const date = today()
    const start: Invoice = {
      id: crypto.randomUUID(), number: nextNumber(invoices, date), date, due: addDays(date, 15), seller: business,
      customer: { name: '', address: '', state: business.state, gstin: '' }, lines: [emptyLine()], notes: 'Thank you for your business.', paid: false,
    }
    return <Editor key="new" start={start} isNew />
  }
  const invoice = invoices.find((item) => item.id === id)
  if (!invoice) return <NotFound title="This invoice is not here" text="It was deleted, or it was saved in a different browser." />
  return <Editor key={id} start={invoice} />
}

function Editor({ start, isNew = false }: { start: Invoice; isNew?: boolean }) {
  const { invoices, business } = useApp((state) => state)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const form = useRef<HTMLFormElement>(null)
  const [invoice, setInvoice] = useState(start)
  const [errors, setErrors] = useState<Errors>({})
  const [view, setView] = useState<'edit' | 'preview'>('edit') // only matters on small screens
  const [message, setMessage] = useState<string>(useLocation().state ?? '') // a new invoice arrives here with "Saved"
  const [busy, setBusy] = useState('') // what the page is doing now
  const changed = useRef(false)

  // People already billed, newest first, so a name is typed only once.
  const customers = [...new Map(invoices.map((item) => [item.customer.name, item.customer]).reverse() as [string, Invoice['customer']][]).values()].reverse()

  const blocker = useBlocker(({ currentLocation, nextLocation }) => changed.current && currentLocation.pathname !== nextLocation.pathname)

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (changed.current) event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  /** `fields` are the boxes that changed, so their error messages go away. */
  const change = (part: Partial<Invoice>, fields: string[] = Object.keys(part)) => {
    changed.current = true
    setMessage('')
    setInvoice((old) => ({ ...old, ...part }))
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([name]) => !fields.includes(name))))
  }
  const changeLine = (index: number, part: Partial<Line>) =>
    change({ lines: invoice.lines.map((line, i) => (i === index ? { ...line, ...part } : line)) }, Object.keys(part).map((key) => `lines.${index}.${key}`))

  const save = async (): Promise<boolean> => {
    if (busy) return false
    const found = checkInvoice(invoice, invoices)
    setErrors(found)
    if (Object.keys(found).length) {
      setView('edit')
      setMessage('')
      setTimeout(() => focusFirstError(form.current, found))
      return false
    }
    // An edited example is a real invoice from now on.
    const edited = changed.current
    changed.current = false
    setBusy('Saving…')
    try {
      await dispatch(saveInvoice({ ...invoice, sample: invoice.sample && !edited }))
      // Typing can go on while it saves, and those letters are not saved yet.
      setMessage(changed.current ? '' : 'Saved')
      return true
    } catch (error) {
      changed.current ||= edited
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ number: error.message })
        setView('edit')
        setTimeout(() => focusFirstError(form.current, { number: error.message }))
      } else setMessage(messageOf(error))
      return false
    } finally {
      setBusy('')
    }
  }

  const getPdf = async () => {
    if (!await save()) return
    setBusy('Making your PDF…')
    try {
      const { makePdf } = await import('@/lib/pdf')
      download(await makePdf(invoice), `${invoice.number.replaceAll('/', '-')}.pdf`)
      setMessage('Saved and downloaded')
    } catch {
      setMessage('The PDF could not be made. Check your internet and try again.')
    }
    setBusy('')
  }

  // After the first save, the address gets the id of the new invoice.
  const saved = invoices.some((item) => item.id === invoice.id)
  useEffect(() => {
    if (isNew && saved && !busy) navigate(`/invoices/${invoice.id}`, { replace: true, state: message })
  }, [isNew, saved, busy, message, invoice.id, navigate])

  const remove = async () => {
    if (busy || !await dispatch(orNotice(deleteInvoice(invoice.id)))) return
    changed.current = false
    navigate('/')
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <Link to="/" className="text-btn">All invoices</Link>
          <h1>{isNew ? 'New invoice' : start.number}</h1>
        </div>
        <p role="status" className="font-semibold text-soft">{busy || message}</p>
        <button type="button" className="btn-plain" onClick={save} disabled={Boolean(busy)}>Save</button>
        <button type="button" className="btn-main" onClick={getPdf} disabled={Boolean(busy)}>Download PDF</button>
      </div>

      <div role="group" aria-label="Show" className="mb-4 grid grid-cols-2 rounded-md border border-line bg-white p-1 lg:hidden">
        {(['edit', 'preview'] as const).map((name) => (
          <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)} className="min-h-10 rounded font-semibold aria-pressed:bg-ink aria-pressed:text-white">{name === 'edit' ? 'Edit' : 'Preview'}</button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
        <form ref={form} noValidate onSubmit={(event) => { event.preventDefault(); save() }} className={`space-y-5 lg:block ${view === 'edit' ? '' : 'hidden'}`}>
          <section className="panel grid gap-4 sm:grid-cols-3" aria-label="Invoice">
            <Field label="Invoice number" name="number" required maxLength={16} value={invoice.number} onChange={(number) => change({ number: number.trim() })} error={errors.number} />
            <div className="font-semibold">
              <Label text="Date" required />
              <DatePicker name="date" label="Date" value={invoice.date} onChange={(date) => change({ date }, ['date', 'due', 'number'])} error={errors.date && 'date-error'} />
              <ErrorText id="date-error" text={errors.date} />
            </div>
            <div className="font-semibold">
              Pay by
              <DatePicker name="due" label="Pay by" value={invoice.due} onChange={(due) => change({ due })} clearable error={errors.due && 'due-error'} />
              <ErrorText id="due-error" text={errors.due} />
            </div>
          </section>

          <section className="panel" aria-labelledby="customer-title">
            <h2 id="customer-title" className="mb-3">Customer</h2>
            {customers.length > 0 && (
              <div className="mb-4 font-semibold">
                Someone you billed before
                <Select options={customers.map(({ name }) => ({ value: name, label: name }))} value={customers.some(({ name }) => name === invoice.customer.name) ? invoice.customer.name : ''} label="Someone you billed before" placeholder="Choose to fill in their details" onChange={(name) => change({ customer: customers.find((customer) => customer.name === name)! }, ['customer.name', 'customer.address', 'customer.state', 'customer.gstin'])} />
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <PartyFields party={invoice.customer} prefix="customer." errors={errors} onChange={(part) => change({ customer: { ...invoice.customer, ...part } }, [...Object.keys(part).map((key) => `customer.${key}`), ...('state' in part ? ['customer.gstin'] : [])])} />
            </div>
          </section>

          <section className="panel" aria-labelledby="items-title">
            <h2 id="items-title" className="mb-3">Items</h2>
            <ul>
              {invoice.lines.map((line, index) => (
                <LineEditor key={line.id} line={line} index={index} errors={errors} onChange={(part) => changeLine(index, part)}
                  onRemove={invoice.lines.length > 1 ? () => { change({ lines: invoice.lines.filter((item) => item !== line) }, Object.keys(errors).filter((name) => name.startsWith('lines.'))) } : undefined} />
              ))}
            </ul>
            <button type="button" className="btn-plain" onClick={() => change({ lines: [...invoice.lines, emptyLine()] })}>Add another item</button>
          </section>

          <section className="panel" aria-label="Notes">
            <Field label="Note for the customer" name="notes" rows={2} maxLength={300} value={invoice.notes} onChange={(notes) => change({ notes })} />
          </section>

          {!isNew && (
            <div className="flex flex-wrap gap-x-6">
              {JSON.stringify(invoice.seller) !== JSON.stringify(business) && business.name && <button type="button" className="text-btn" onClick={() => change({ seller: business })}>Use my latest business details</button>}
              <button type="button" className="text-btn" onClick={remove}>Delete invoice</button>
            </div>
          )}
        </form>

        <div className={`lg:sticky lg:top-4 lg:block ${view === 'preview' ? '' : 'hidden'}`}><Sheet invoice={invoice} /></div>
      </div>

      {blocker.state === 'blocked' && (
        <Confirm title="Leave without saving?" text="Your changes to this invoice will be lost." yes="Leave" no="Keep editing" onYes={() => blocker.proceed()} onNo={() => blocker.reset()} />
      )}
    </>
  )
}
