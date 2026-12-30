import { numbers } from '@/lib/dates'
import { getTitle, getTotals, lineTaxable, type Invoice, type Party } from '@/lib/invoice'
import { amount, inWords, rupees, toNumber, toPaise } from '@/lib/money'
import { STATES } from '@/lib/states'
import { useUpiQr } from '@/lib/useUpiQr'

const PartyText = ({ party }: { party: Party }) => (
  <>
    <p className="font-bold">{party.name || 'Name'}</p>
    <p className="whitespace-pre-line">{party.address || 'Address'}</p>
    {party.state && <p>{STATES[party.state]} ({party.state})</p>}
    {party.gstin && <p>GSTIN: {party.gstin}</p>}
  </>
)

/** The invoice as it looks on paper. src/lib/pdf.tsx draws the same thing as a PDF. */
export default function Sheet({ invoice }: { invoice: Invoice }) {
  const { seller, customer, lines } = invoice
  const totals = getTotals(invoice)
  const qr = useUpiQr(invoice)
  const sums = [
    ['Taxable amount', rupees(totals.taxable)],
    ...(totals.sameState ? [['CGST', rupees(totals.cgst)], [totals.stateTax, rupees(totals.sgst)]] : [['IGST', rupees(totals.igst)]]),
    ...(totals.roundOff ? [['Round off', rupees(totals.roundOff)]] : []),
  ]

  return (
    <div className="overflow-x-auto">
      <div className="sheet-frame">
        <article aria-label="Invoice preview" className="sheet flex flex-col border border-line bg-white">
          <div className="flex justify-between gap-[3em]">
            <div>
              <p className="text-[1.9em] leading-tight font-bold text-brand">{seller.name || 'Your business'}</p>
              <p className="whitespace-pre-line">{seller.address}</p>
              {seller.state && <p>{STATES[seller.state]} ({seller.state})</p>}
              {seller.gstin && <p className="font-semibold">GSTIN: {seller.gstin}</p>}
              <p>{[seller.phone, seller.email].filter(Boolean).join(', ')}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[1.6em] leading-tight font-bold">{getTitle(invoice)}</p>
              <p className="font-semibold">{invoice.number}</p>
              <p>Date: {numbers(invoice.date)}</p>
              {invoice.due && <p>Pay by: {numbers(invoice.due)}</p>}
            </div>
          </div>

          <div className="mt-[1.5em] flex justify-between gap-[3em] border-y-[3px] border-double border-brand py-[1em]">
            <div><p className="text-soft">Bill to</p><PartyText party={customer} /></div>
            <div className="shrink-0 text-right"><p className="text-soft">Place of supply</p><p className="font-semibold">{customer.state ? `${STATES[customer.state]} (${customer.state})` : 'Not chosen'}</p></div>
          </div>

          <table className="mt-[1.2em] w-full border-collapse">
            <thead><tr><th className="left">Item</th><th className="left">HSN</th><th>Quantity</th><th>Price</th><th>Discount</th><th>GST</th><th>Taxable</th></tr></thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id}>
                  <td className="left max-w-[22em] break-words">{line.description || 'Item'}</td>
                  <td className="left">{line.hsn}</td>
                  <td className="whitespace-nowrap">{toNumber(line.quantity)} {line.unit}</td>
                  <td>{amount(toPaise(line.price))}</td>
                  <td>{line.discount ? `${toNumber(line.discount)}%` : ''}</td>
                  <td>{line.rate}%</td>
                  <td>{amount(lineTaxable(line))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-[1.2em] flex justify-between gap-[3em]">
            <div className="max-w-[28em]">
              <p className="text-soft">Total in words</p>
              <p className="font-semibold">{inWords(totals.total)}</p>
            </div>
            <dl className="w-[21em] shrink-0">
              {sums.map(([name, value]) => <div key={name} className="flex justify-between py-[.15em]"><dt>{name}</dt><dd>{value}</dd></div>)}
              <div className="mt-[.4em] flex justify-between border-t border-ink pt-[.4em] text-[1.35em] font-bold"><dt>Total</dt><dd>{rupees(totals.total)}</dd></div>
            </dl>
          </div>

          <div className="mt-auto flex items-end justify-between gap-[3em] pt-[2.5em]">
            <div className="flex items-end gap-[1.2em]">
              {qr && <div className="shrink-0 text-center"><img src={qr} alt="UPI code to pay this invoice" className="size-[8em]" /><p>Scan to pay</p></div>}
              <p className="max-w-[24em] whitespace-pre-line">{invoice.notes}</p>
            </div>
            <div className="shrink-0 text-right">
              <p>For {seller.name || 'your business'}</p>
              <p className="mt-[3.5em] border-t border-line pt-[.3em]">Authorised signatory</p>
            </div>
          </div>
          <p className="mt-[1.5em] text-soft">Tax payable on reverse charge: No</p>
        </article>
      </div>
    </div>
  )
}
