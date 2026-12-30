import latin400 from '@fontsource/mukta/files/mukta-latin-400-normal.woff?url'
import latin700 from '@fontsource/mukta/files/mukta-latin-700-normal.woff?url'
import hindi400 from '@fontsource/mukta/files/mukta-devanagari-400-normal.woff?url'
import hindi700 from '@fontsource/mukta/files/mukta-devanagari-700-normal.woff?url'
import { Document, Font, Image, Page, pdf, StyleSheet, Text, View } from '@react-pdf/renderer'
import { numbers } from './dates'
import { getTitle, getTotals, lineTaxable, type Invoice } from './invoice'
import { amount, inWords, rupees, toNumber, toPaise } from './money'
import { STATES } from './states'
import { upiQr } from './useUpiQr'

Font.register({ family: 'Mukta', fonts: [{ src: latin400 }, { src: latin700, fontWeight: 700 }] })
// The rupee sign and Hindi letters are in this file.
Font.register({ family: 'Mukta Hindi', fonts: [{ src: hindi400 }, { src: hindi700, fontWeight: 700 }] })
Font.registerHyphenationCallback((word) => [word])

const RED = '#a11d26'
const LINE = '#d8dbe4'
const SOFT = '#575c70'

const s = StyleSheet.create({
  page: { fontFamily: ['Mukta', 'Mukta Hindi'], fontSize: 9.5, lineHeight: 1.4, padding: 34, color: '#1b1e2e' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 24 },
  bold: { fontWeight: 700 },
  soft: { color: SOFT },
  right: { textAlign: 'right' },
  bill: { marginTop: 14, paddingVertical: 10, borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: RED },
  line: { flexDirection: 'row', borderBottomWidth: 0.7, borderColor: LINE, paddingVertical: 4 },
})

// How wide each column of the table is, out of 100.
const WIDTHS = [32, 10, 13, 13, 10, 7, 15]

function Row({ cells, head = false }: { cells: string[]; head?: boolean }) {
  return (
    <View style={head ? [s.line, s.bold, { borderColor: '#1b1e2e' }] : s.line} wrap={false} fixed={head}>
      {cells.map((cell, index) => <Text key={index} style={{ width: `${WIDTHS[index]}%`, paddingHorizontal: 3, textAlign: index < 2 ? 'left' : 'right' }}>{cell}</Text>)}
    </View>
  )
}

function InvoicePdf({ invoice, qr }: { invoice: Invoice; qr?: string }) {
  const { seller, customer } = invoice
  const totals = getTotals(invoice)
  const sums = [
    ['Taxable amount', totals.taxable],
    ...(totals.sameState ? [['CGST', totals.cgst], [totals.stateTax, totals.sgst]] : [['IGST', totals.igst]]),
    ...(totals.roundOff ? [['Round off', totals.roundOff]] : []),
  ] as [string, number][]
  const place = `${STATES[customer.state]} (${customer.state})`
  const contact = [seller.phone, seller.email].filter(Boolean).join(', ')

  return (
    <Document title={`Invoice ${invoice.number}`} author={seller.name}>
      <Page size="A4" style={s.page}>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: 700, color: RED, lineHeight: 1.3 }}>{seller.name}</Text>
            <Text>{seller.address}</Text>
            <Text>{STATES[seller.state]} ({seller.state})</Text>
            <Text style={s.bold}>GSTIN: {seller.gstin}</Text>
            {contact ? <Text>{contact}</Text> : null}
          </View>
          <View style={s.right}>
            <Text style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.3 }}>{getTitle(invoice)}</Text>
            <Text style={s.bold}>{invoice.number}</Text>
            <Text>Date: {numbers(invoice.date)}</Text>
            {invoice.due ? <Text>Pay by: {numbers(invoice.due)}</Text> : null}
          </View>
        </View>

        <View style={[s.row, s.bill]}>
          <View style={{ flex: 1 }}>
            <Text style={s.soft}>Bill to</Text>
            <Text style={s.bold}>{customer.name}</Text>
            <Text>{customer.address}</Text>
            <Text>{place}</Text>
            {customer.gstin ? <Text>GSTIN: {customer.gstin}</Text> : null}
          </View>
          <View style={s.right}><Text style={s.soft}>Place of supply</Text><Text style={s.bold}>{place}</Text></View>
        </View>

        <View style={{ marginTop: 10 }}>
          <Row head cells={['Item', 'HSN', 'Quantity', 'Price', 'Discount', 'GST', 'Taxable']} />
          {invoice.lines.map((line) => (
            <Row key={line.id} cells={[line.description, line.hsn, `${toNumber(line.quantity)} ${line.unit}`, amount(toPaise(line.price)), line.discount ? `${toNumber(line.discount)}%` : '', `${line.rate}%`, amount(lineTaxable(line))]} />
          ))}
        </View>

        <View style={[s.row, { marginTop: 12 }]} wrap={false}>
          <View style={{ flex: 1 }}><Text style={s.soft}>Total in words</Text><Text style={s.bold}>{inWords(totals.total)}</Text></View>
          <View style={{ width: 200 }}>
            {sums.map(([name, value]) => <View key={name} style={s.row}><Text>{name}</Text><Text>{rupees(value)}</Text></View>)}
            <View style={[s.row, { marginTop: 4, paddingTop: 4, borderTopWidth: 0.8, fontSize: 13, fontWeight: 700 }]}><Text>Total</Text><Text>{rupees(totals.total)}</Text></View>
          </View>
        </View>

        <View style={[s.row, { marginTop: 'auto', paddingTop: 24, alignItems: 'flex-end' }]} wrap={false}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, flex: 1 }}>
            {qr ? <View style={{ alignItems: 'center' }}><Image src={qr} style={{ width: 76, height: 76 }} /><Text>Scan to pay</Text></View> : null}
            <Text style={{ flex: 1 }}>{invoice.notes}</Text>
          </View>
          <View style={s.right}>
            <Text>For {seller.name}</Text>
            <Text style={{ marginTop: 34, paddingTop: 3, borderTopWidth: 0.7, borderColor: LINE }}>Authorised signatory</Text>
          </View>
        </View>
        <Text style={[s.soft, { marginTop: 12 }]}>Tax payable on reverse charge: No</Text>
      </Page>
    </Document>
  )
}

export async function makePdf(invoice: Invoice): Promise<Blob> {
  return pdf(<InvoicePdf invoice={invoice} qr={await upiQr(invoice)} />).toBlob()
}
