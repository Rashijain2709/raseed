import { addDays, financialYear } from '@/lib/dates'
import { checkCharacter } from '@/lib/gstin'
import type { Business, Invoice, Line, Party } from '@/lib/invoice'

// Everything here is invented. The GSTINs have the right shape but belong to nobody.
const gstin = (state: string, letter: string) => {
  const first14 = `${state}${letter.repeat(5)}0000${letter}1Z`
  return first14 + checkCharacter(first14)
}

export const sampleBusiness: Business = {
  name: 'Example Print Works', address: 'Shop 4, Example Market\nPune 411001', state: '27', gstin: gstin('27', 'A'),
  phone: '', email: 'hello@example.com', upi: 'example@demo',
}

const cafe: Party = { name: 'Sample Cafe', address: '12 Example Road\nMumbai 400001', state: '27', gstin: gstin('27', 'B') }
const school: Party = { name: 'Demo Public School', address: '7 Example Nagar\nSurat 395001', state: '24', gstin: gstin('24', 'C') }
const guest: Party = { name: 'Test Traders', address: '45 Example Street\nBengaluru 560001', state: '29', gstin: '' }

const line = (id: string, description: string, hsn: string, quantity: string, unit: string, price: string, rate: number, discount = ''): Line => ({ id, description, hsn, quantity, unit, price, discount, rate })

export function sampleInvoices(today: string): Invoice[] {
  const make = (count: number, daysAgo: number, customer: Party, lines: Line[], paid: boolean): Invoice => {
    const date = addDays(today, -daysAgo)
    return { id: `sample-${count}`, number: `INV/${financialYear(date)}/${String(count).padStart(3, '0')}`, date, due: addDays(date, 15), seller: sampleBusiness, customer, lines, notes: 'Thank you for your business.', paid, sample: true }
  }
  return [
    make(5, 2, cafe, [line('a', 'Menu cards, printed both sides', '4911', '120', 'Pcs', '45', 18, '5'), line('b', 'Paper bags with logo', '4819', '500', 'Pcs', '6.50', 5)], false),
    make(4, 9, guest, [line('a', 'Logo design', '9983', '1', 'Nos', '12500', 18)], false),
    make(3, 24, school, [line('a', 'Exercise books, 200 pages', '4820', '800', 'Pcs', '38', 0), line('b', 'Annual day banners', '4911', '6', 'Pcs', '1450', 18)], false),
    make(2, 38, cafe, [line('a', 'Bill books, 100 pages', '4820', '40', 'Pcs', '110', 18)], true),
    make(1, 52, school, [line('a', 'Certificates on thick paper', '4911', '350', 'Pcs', '22', 18, '10')], true),
  ]
}
