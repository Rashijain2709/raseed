import { describe, expect, it } from 'vitest'
import { financialYear } from '@/lib/dates'
import { checkCharacter, gstinError } from '@/lib/gstin'
import { checkInvoice, EMPTY_BUSINESS, emptyLine, getTotals, nextNumber, upiLink, type Invoice, type Line } from '@/lib/invoice'
import { inWords, rupees, toPaise } from '@/lib/money'

const line = (change: Partial<Line>): Line => ({ ...emptyLine(), description: 'Item', hsn: '9983', ...change })
const invoice = (change: Partial<Invoice> = {}): Invoice => ({
  id: 'a', number: 'INV/26-27/001', date: '2026-05-10', due: '', notes: '', paid: false,
  seller: { ...EMPTY_BUSINESS, name: 'Shop', state: '27' },
  customer: { name: 'Buyer', address: 'Pune', state: '27', gstin: '' },
  lines: [line({ price: '1000' })],
  ...change,
})

describe('tax', () => {
  it('is split in two halves inside the same state', () => {
    expect(getTotals(invoice())).toMatchObject({ taxable: 100000, cgst: 9000, sgst: 9000, igst: 0, total: 118000, stateTax: 'SGST' })
  })
  it('is all IGST for a different state', () => {
    const other = invoice({ customer: { name: 'Buyer', address: 'Surat', state: '24', gstin: '' } })
    expect(getTotals(other)).toMatchObject({ cgst: 0, sgst: 0, igst: 18000, total: 118000 })
  })
  it('is UTGST in a union territory without an assembly', () => {
    expect(getTotals(invoice({ seller: { ...EMPTY_BUSINESS, state: '04' } })).stateTax).toBe('UTGST')
  })
  it('is added up for each rate, after discounts', () => {
    const { rows, taxable } = getTotals(invoice({ lines: [line({ price: '200', quantity: '2.5', discount: '10', rate: 5 }), line({ price: '99.99' }), line({ price: '50', rate: 5 })] }))
    expect(rows.map((row) => [row.rate, row.taxable, row.cgst])).toEqual([[5, 50000, 1250], [18, 9999, 900]])
    expect(taxable).toBe(59999)
  })
  it('rounds the total to a full rupee and shows the difference', () => {
    const totals = getTotals(invoice({ lines: [line({ price: '99.99' })] }))
    expect(totals.total % 100).toBe(0)
    expect(totals.taxable + totals.tax + totals.roundOff).toBe(totals.total)
  })
})

describe('money', () => {
  it('uses Indian commas and exact paise', () => {
    expect(rupees(1234567890)).toBe('₹1,23,45,678.90')
    expect(toPaise('1,250.50')).toBe(125050)
    expect(toPaise('0.29')).toBe(29)
    expect(toPaise('abc')).toBe(0)
  })
  it('is written in lakh and crore', () => {
    expect(inWords(12345600)).toBe('Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six Only')
    expect(inWords(2000000050)).toBe('Rupees Two Crore and Fifty Paise Only')
    expect(inWords(0)).toBe('Rupees Zero Only')
  })
})

describe('GSTIN', () => {
  const good = `27AAAAA0000A1Z${checkCharacter('27AAAAA0000A1Z')}`
  it('matches a published example', () => expect(checkCharacter('27AAPFU0939F1Z')).toBe('V'))
  it('accepts a correct one and finds mistakes', () => {
    expect(gstinError(good, '27')).toBeUndefined()
    expect(gstinError(good.replace('0000', '0001'), '27')).toMatch('typing mistake')
    expect(gstinError(good, '24')).toMatch('belongs to Maharashtra')
    expect(gstinError('27AAAAA', '27')).toMatch('15 characters')
  })
})

describe('invoice', () => {
  it('counts numbers again each financial year', () => {
    expect(financialYear('2027-03-31')).toBe('26-27')
    expect(financialYear('2027-04-01')).toBe('27-28')
    expect(nextNumber([invoice(), invoice({ number: 'INV/26-27/009' })], '2026-06-01')).toBe('INV/26-27/010')
    expect(nextNumber([invoice()], '2027-04-01')).toBe('INV/27-28/001')
  })
  it('finds a repeated number, but not in another year', () => {
    expect(checkInvoice(invoice({ id: 'b' }), [invoice()]).number).toMatch('Another invoice')
    expect(checkInvoice(invoice({ id: 'b', date: '2027-05-01' }), [invoice()]).number).toBeUndefined()
  })
  it('names each box with a problem', () => {
    const errors = checkInvoice(invoice({ number: 'A NUMBER THAT IS TOO LONG', due: '2026-05-01', lines: [line({ hsn: '99', quantity: '0', discount: '120' })] }), [])
    expect(Object.keys(errors).sort()).toEqual(['due', 'lines.0.discount', 'lines.0.hsn', 'lines.0.price', 'lines.0.quantity', 'number'])
    expect(checkInvoice(invoice(), [])).toEqual({})
  })
  it('makes a UPI link with the amount in rupees', () => {
    expect(upiLink({ ...EMPTY_BUSINESS, name: 'My Shop', upi: 'shop@bank' }, 118000, 'INV/26-27/001')).toBe('upi://pay?pa=shop%40bank&pn=My%20Shop&am=1180.00&cu=INR&tn=INV%2F26-27%2F001')
  })
})
