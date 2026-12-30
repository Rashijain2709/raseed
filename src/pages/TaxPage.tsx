import { useState } from 'react'
import Select from '@/components/Select'
import { download } from '@/lib/download'
import { amount, rupees } from '@/lib/money'
import { getMonths, monthCsv, monthTax } from '@/lib/tax'
import { useApp } from '@/store'
import NotFound from './NotFound'

const monthName = (month: string) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))

export default function TaxPage() {
  const invoices = useApp((state) => state.invoices)
  const months = getMonths(invoices)
  const [chosen, setChosen] = useState(months[0] ?? '')
  const month = months.includes(chosen) ? chosen : months[0]

  if (!month) return <NotFound title="No tax to show yet" text="Make an invoice, and its tax will be added up here." />

  const { count, rows, sum } = monthTax(invoices, month)
  const columns = ['taxable', 'cgst', 'sgst', 'igst'] as const

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <h1>Tax summary</h1>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-52"><Select options={months.map((value) => ({ value, label: monthName(value) }))} value={month} label="Month" onChange={setChosen} /></div>
          <button type="button" className="btn-plain" onClick={() => download(new Blob(['\uFEFF', monthCsv(invoices, month)], { type: 'text/csv;charset=utf-8' }), `gst-${month}.csv`)}>Download as CSV</button>
        </div>
      </div>

      <section className="panel">
        <p className="text-soft">GST charged in {monthName(month)}</p>
        <p className="text-4xl leading-tight font-bold">{rupees(sum.cgst + sum.sgst + sum.igst)}</p>
        <p className="mb-5">on sales of {rupees(sum.taxable)}, from {count} {count === 1 ? 'invoice' : 'invoices'}</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-right tabular-nums [&_td]:border-t [&_td]:border-line [&_td]:py-2.5 [&_td]:pl-4 [&_th]:py-2.5 [&_th]:pl-4">
            <thead><tr><th className="text-left">Rate</th><th>Taxable</th><th>CGST</th><th>SGST or UTGST</th><th>IGST</th></tr></thead>
            <tbody>
              {rows.map((row) => <tr key={row.rate}><td className="text-left">{row.rate}%</td>{columns.map((key) => <td key={key}>{amount(row[key])}</td>)}</tr>)}
              <tr className="font-bold"><td className="text-left">Total</td>{columns.map((key) => <td key={key}>{amount(sum[key])}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm text-soft">This adds up your sales only. It does not take away the GST you paid on things you bought.</p>
      </section>
    </div>
  )
}
