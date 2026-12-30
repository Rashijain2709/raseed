import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Field, { focusFirstError } from '@/components/Field'
import PartyFields from '@/components/PartyFields'
import { checkBusiness, type Business, type Errors } from '@/lib/invoice'
import { useApp, useAppDispatch } from '@/store'
import { orNotice, saveBusiness } from '@/store/account'

export default function BusinessPage() {
  const saved = useApp((state) => state.business)
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const startInvoice = useSearchParams()[0].has('first')
  const form = useRef<HTMLFormElement>(null)
  const [business, setBusiness] = useState(saved)
  const [errors, setErrors] = useState<Errors>({})
  const [done, setDone] = useState(false)

  const change = (part: Partial<Business>) => {
    setBusiness((old) => ({ ...old, ...part }))
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([name]) => !(name in part))))
    setDone(false)
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const found = checkBusiness(business)
    setErrors(found)
    if (Object.keys(found).length) return focusFirstError(form.current, found)
    if (!await dispatch(orNotice(saveBusiness(business)))) return
    if (startInvoice) navigate('/invoices/new')
    else setDone(true)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1>My business</h1>
      <p className="mt-1 mb-5 text-soft">{startInvoice ? 'Fill this in once, and then make your first invoice.' : 'This goes on every new invoice. Invoices you already made keep the old details.'}</p>
      <form ref={form} onSubmit={submit} noValidate className="panel grid gap-4 sm:grid-cols-2">
        <PartyFields party={business} prefix="" errors={errors} onChange={change} gstinNeeded />
        <Field label="Phone" name="phone" type="tel" maxLength={15} value={business.phone} onChange={(phone) => change({ phone })} />
        <Field label="Email" name="email" type="email" value={business.email} onChange={(email) => change({ email })} />
        <div className="sm:col-span-2">
          <Field label="UPI ID" name="upi" placeholder="name@bank" value={business.upi} onChange={(upi) => change({ upi: upi.trim() })} error={errors.upi} />
          <p className="mt-1 text-sm text-soft">Adds a QR code to the invoice. Customers scan it to pay the exact amount.</p>
        </div>
        <div className="flex items-center gap-4 sm:col-span-2">
          <button type="submit" className="btn-main">{startInvoice ? 'Save and make an invoice' : 'Save'}</button>
          <p role="status" className="font-semibold text-paid">{done && 'Saved'}</p>
        </div>
      </form>
    </div>
  )
}
