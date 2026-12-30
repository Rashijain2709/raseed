import { z } from 'zod'

const text = (max: number) => z.string().max(max)
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const party = { name: text(120), address: text(500), state: text(2), gstin: text(15) }
export const business = z.object({ ...party, phone: text(15), email: text(120), upi: text(120) })

// The site checks the details and explains each problem. This makes sure that only a real invoice is saved.
export const invoice = z.object({
  id: z.string().regex(/^[\w-]{1,64}$/),
  number: z.string().regex(/^[A-Za-z0-9/-]{1,16}$/),
  date,
  due: date.or(z.literal('')),
  seller: business,
  customer: z.object(party),
  lines: z.array(z.object({
    id: text(64), description: text(120), hsn: text(8), quantity: text(10), unit: text(10), price: text(13), discount: text(5),
    rate: z.number().min(0).max(100),
  })).min(1).max(200),
  notes: text(300),
  paid: z.boolean(),
})

export const imported = z.object({ business: business.nullable(), invoices: z.array(invoice).max(1000) })

export const login = z.object({ email: z.string().trim().toLowerCase().max(254), password: z.string().max(200) })

export const signup = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a complete email address.')),
  password: z.string()
    .min(8, 'Use at least 8 characters.')
    .refine((value) => Buffer.byteLength(value) <= 72, 'This password is too long.'), // bcrypt ignores the rest
})
