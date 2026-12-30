import { financialYear, isDate } from './dates'
import { gstinError } from './gstin'
import { toNumber, toPaise } from './money'
import { stateTaxName } from './states'

export type Party = { name: string; address: string; state: string; gstin: string }
export type Business = Party & { phone: string; email: string; upi: string }

// Numbers stay as typed text, so a half-typed "12." is not changed while typing.
export type Line = { id: string; description: string; hsn: string; quantity: string; unit: string; price: string; discount: string; rate: number }

export type Invoice = {
  id: string
  number: string
  date: string
  due: string
  seller: Business // a copy, so an old invoice keeps the details it was sent with
  customer: Party
  lines: Line[]
  notes: string
  paid: boolean
  sample?: boolean
}

export const RATES = [0, 0.25, 3, 5, 18, 40]
export const UNITS = ['Nos', 'Pcs', 'Kg', 'Litre', 'Metre', 'Box', 'Set', 'Hour', 'Day', 'Month']

export const EMPTY_BUSINESS: Business = { name: '', address: '', state: '', gstin: '', phone: '', email: '', upi: '' }
export const emptyLine = (): Line => ({ id: crypto.randomUUID(), description: '', hsn: '', quantity: '1', unit: 'Nos', price: '', discount: '', rate: 18 })

/** What one line costs before tax, after its discount. */
export function lineTaxable(line: Line): number {
  const gross = Math.round((Math.round(toNumber(line.quantity) * 1000) * toPaise(line.price)) / 1000)
  return gross - Math.round((gross * Math.min(toNumber(line.discount), 100)) / 100)
}

export type TaxRow = { rate: number; taxable: number; cgst: number; sgst: number; igst: number }

/** The same state pays half to the centre and half to the state. A different state pays it all as IGST. */
export function getTotals(invoice: Pick<Invoice, 'lines' | 'seller' | 'customer'>) {
  const sameState = !invoice.customer.state || invoice.customer.state === invoice.seller.state
  const byRate = new Map<number, number>()
  for (const line of invoice.lines) byRate.set(line.rate, (byRate.get(line.rate) ?? 0) + lineTaxable(line))

  const rows: TaxRow[] = [...byRate]
    .filter(([, taxable]) => taxable > 0)
    .sort(([a], [b]) => a - b)
    .map(([rate, taxable]) => {
      const half = Math.round((taxable * rate) / 200)
      return sameState
        ? { rate, taxable, cgst: half, sgst: half, igst: 0 }
        : { rate, taxable, cgst: 0, sgst: 0, igst: Math.round((taxable * rate) / 100) }
    })

  const add = (key: Exclude<keyof TaxRow, 'rate'>) => rows.reduce((sum, row) => sum + row[key], 0)
  const [taxable, cgst, sgst, igst] = [add('taxable'), add('cgst'), add('sgst'), add('igst')]
  const exact = taxable + cgst + sgst + igst
  const total = Math.round(exact / 100) * 100 // to the nearest rupee
  return { sameState, stateTax: stateTaxName(invoice.seller.state), rows, taxable, cgst, sgst, igst, tax: cgst + sgst + igst, roundOff: total - exact, total }
}

/** INV/26-27/001, then 002. The count starts again each financial year. */
export function nextNumber(invoices: Invoice[], date: string): string {
  const start = `INV/${financialYear(date)}/`
  const used = invoices.filter((invoice) => invoice.number.startsWith(start)).map((invoice) => Number(invoice.number.slice(start.length)) || 0)
  return start + String(Math.max(0, ...used) + 1).padStart(3, '0')
}

/** A sale with no GST at all has a different name in the GST rules. */
export const getTitle = (invoice: Invoice) => (invoice.lines.every((line) => line.rate === 0) ? 'Bill of supply' : 'Tax invoice')

export type Status = 'paid' | 'unpaid' | 'overdue'
export const getStatus = (invoice: Invoice, today: string): Status => (invoice.paid ? 'paid' : invoice.due && invoice.due < today ? 'overdue' : 'unpaid')

// Each key is the name of the box with the problem, like "customer.name" or "lines.0.price".
export type Errors = Record<string, string>

export function checkParty(party: Party, prefix: string, gstinNeeded: boolean): Errors {
  const errors: Errors = {}
  if (!party.name.trim()) errors[`${prefix}name`] = 'Enter the name.'
  if (!party.address.trim()) errors[`${prefix}address`] = 'Enter the address.'
  if (!party.state) errors[`${prefix}state`] = 'Choose the state.'
  if (party.gstin || gstinNeeded) {
    const problem = gstinError(party.gstin, party.state)
    if (problem) errors[`${prefix}gstin`] = problem
  }
  return errors
}

export function checkBusiness(business: Business): Errors {
  const errors = checkParty(business, '', true)
  if (business.upi && !/^[\w.-]{2,}@[a-zA-Z][\w-]+$/.test(business.upi)) errors.upi = 'A UPI ID looks like name@bank.'
  return errors
}

export function checkInvoice(invoice: Invoice, others: Invoice[]): Errors {
  const errors: Errors = {}
  if (!/^[A-Za-z0-9/-]{1,16}$/.test(invoice.number)) errors.number = 'Use up to 16 letters, numbers, / or -.'
  else if (others.some((other) => other.id !== invoice.id && other.number.toLowerCase() === invoice.number.toLowerCase() && financialYear(other.date) === financialYear(invoice.date))) {
    errors.number = 'Another invoice this year has this number.'
  }
  if (!isDate(invoice.date)) errors.date = 'Choose the invoice date.'
  if (invoice.due && invoice.due < invoice.date) errors.due = 'This is before the invoice date.'
  Object.assign(errors, checkParty(invoice.customer, 'customer.', false))
  invoice.lines.forEach((line, index) => {
    if (!line.description.trim()) errors[`lines.${index}.description`] = 'Enter what you sold.'
    if (!/^(\d{4}|\d{6}|\d{8})$/.test(line.hsn)) errors[`lines.${index}.hsn`] = 'Use 4, 6 or 8 digits.'
    if (!toNumber(line.quantity)) errors[`lines.${index}.quantity`] = 'Enter a number.'
    if (!toPaise(line.price)) errors[`lines.${index}.price`] = 'Enter the price.'
    if (line.discount && (Number.isNaN(Number(line.discount)) || Number(line.discount) < 0 || Number(line.discount) > 100)) errors[`lines.${index}.discount`] = 'Use 0 to 100.'
  })
  return errors
}

/** The text inside a UPI QR code. Payment apps read it to fill in the amount. */
export function upiLink(seller: Business, total: number, number: string): string {
  const fields = { pa: seller.upi, pn: seller.name, am: (total / 100).toFixed(2), cu: 'INR', tn: number }
  return `upi://pay?${Object.entries(fields).map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')}`
}
