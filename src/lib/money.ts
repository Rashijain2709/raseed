// All money is counted in paise, as whole numbers, so that sums are always exact.

/** Reads what someone typed, like "1,250.50", as paise. Anything that is not an amount is 0. */
export const toPaise = (text: string) => Math.round(toNumber(text) * 100)

export function toNumber(text: string): number {
  const number = Number(text.replaceAll(',', '').trim())
  return Number.isFinite(number) && number > 0 ? number : 0
}

const format = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const amount = (paise: number) => format.format(paise / 100)
export const rupees = (paise: number) => `${paise < 0 ? '-' : ''}₹${amount(Math.abs(paise))}`

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function words(number: number): string {
  if (number < 20) return ONES[number]
  if (number < 100) return `${TENS[Math.floor(number / 10)]} ${ONES[number % 10]}`.trim()
  for (const [size, name] of [[1e7, 'Crore'], [1e5, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']] as const) {
    if (number >= size) return `${words(Math.floor(number / size))} ${name} ${words(number % size)}`.trim()
  }
  return ''
}

/** 12345600 paise is "Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six Only". */
export function inWords(paise: number): string {
  const rest = paise % 100
  return `Rupees ${words(Math.floor(paise / 100)) || 'Zero'}${rest ? ` and ${words(rest)} Paise` : ''} Only`
}
