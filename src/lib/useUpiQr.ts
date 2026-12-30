import { useEffect, useState } from 'react'
import { getTotals, upiLink, type Invoice } from './invoice'

export async function upiQr(invoice: Invoice): Promise<string | undefined> {
  const { total } = getTotals(invoice)
  if (!invoice.seller.upi || !total) return
  const { toDataURL } = await import('qrcode')
  return toDataURL(upiLink(invoice.seller, total, invoice.number), { margin: 0, width: 240 })
}

/** The picture of the UPI QR code, made again whenever the amount changes. */
export function useUpiQr(invoice: Invoice) {
  const [qr, setQr] = useState<string>()
  const { total } = getTotals(invoice)
  useEffect(() => {
    let current = true
    upiQr(invoice).then((image) => { if (current) setQr(image) }).catch(() => { if (current) setQr(undefined) })
    return () => { current = false }
    // Only these change the code.
  }, [invoice.seller, invoice.number, total])
  return qr
}
