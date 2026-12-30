import { getTotals, type Invoice, type TaxRow } from './invoice'
import { STATES } from './states'

/** Adds up the tax of one month, "2026-12", for each rate. */
export function monthTax(invoices: Invoice[], month: string) {
  const inMonth = invoices.filter((invoice) => invoice.date.startsWith(month))
  const rows = new Map<number, TaxRow>()
  for (const invoice of inMonth) {
    for (const row of getTotals(invoice).rows) {
      const old = rows.get(row.rate) ?? { rate: row.rate, taxable: 0, cgst: 0, sgst: 0, igst: 0 }
      rows.set(row.rate, { rate: row.rate, taxable: old.taxable + row.taxable, cgst: old.cgst + row.cgst, sgst: old.sgst + row.sgst, igst: old.igst + row.igst })
    }
  }
  const list = [...rows.values()].sort((a, b) => a.rate - b.rate)
  const sum = list.reduce((all, row) => ({ taxable: all.taxable + row.taxable, cgst: all.cgst + row.cgst, sgst: all.sgst + row.sgst, igst: all.igst + row.igst }), { taxable: 0, cgst: 0, sgst: 0, igst: 0 })
  return { count: inMonth.length, rows: list, sum }
}

export const getMonths = (invoices: Invoice[]) => [...new Set(invoices.map((invoice) => invoice.date.slice(0, 7)))].sort().reverse()

// A spreadsheet runs text that starts with these as a formula, so a quote mark goes in front.
const cell = (value: string) => `"${(/^[=+\-@\t]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`

/** One row for each invoice and rate, ready for an accountant. */
export function monthCsv(invoices: Invoice[], month: string): string {
  const money = (paise: number) => (paise / 100).toFixed(2)
  const rows = invoices
    .filter((invoice) => invoice.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((invoice) => getTotals(invoice).rows.map((row) => [
      invoice.number, invoice.date, invoice.customer.name, invoice.customer.gstin, STATES[invoice.customer.state] ?? '',
      String(row.rate), money(row.taxable), money(row.cgst), money(row.sgst), money(row.igst),
    ]))
  const head = ['Invoice', 'Date', 'Customer', 'Customer GSTIN', 'Place of supply', 'GST rate', 'Taxable', 'CGST', 'SGST or UTGST', 'IGST']
  return [head, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
}
