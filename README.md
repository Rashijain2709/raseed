# Raseed

Make GST invoices for a business in India, download them as PDF, and see the tax for each month. It works without an account, and an account keeps the invoices on every device.

Live site: https://raseed-gst.vercel.app

## What it does

- Splits the tax into CGST and SGST (or UTGST) for the same state, and IGST for a different state
- Shows the invoice on A4 paper while you type
- Downloads a real PDF, with page breaks, Hindi text and the ₹ sign
- Finds typing mistakes in a GSTIN by working out its last character
- Adds a UPI QR code with the exact amount to pay
- Numbers invoices in order and starts again each financial year
- Keeps a list of paid, unpaid and overdue invoices
- Adds up the tax for a month and downloads it as CSV
- Saves invoices in the browser, or in an account that opens on any device

## Built with

- Frontend: React, TypeScript, Redux Toolkit, React Router, Tailwind CSS, React PDF and Vite
- Backend: Node.js, Express, MongoDB with Mongoose, and Zod
- Tests: Vitest, Testing Library and Supertest

## Run it

```bash
npm install
npm run dev:api   # the backend, with a database in memory
npm run dev       # the site, in a second terminal
```

The site also works without the backend, but then nobody can log in. To use a real database, set `MONGO_URI` and `MONGO_PASSWORD` as in `.env.example`.

`npm test` runs the tests and `npm run build` makes the finished site.

## How it is made

- `src/lib/invoice.ts` has the tax sums. Money is counted in paise as whole numbers, so no amount is lost to rounding inside the computer.
- `src/lib/gstin.ts` checks a GSTIN.
- `src/lib/pdf.tsx` draws the PDF. It loads only when someone downloads an invoice, so the site opens fast.
- `src/store` holds the invoices. A guest's are saved in the browser and an account's are sent to the backend.
- `server/` is the Express backend. On Vercel it runs as one serverless function, from `api/index.ts`.

## How accounts are kept safe

- Passwords are saved as bcrypt hashes.
- The login cookie cannot be read by page scripts, and the database holds only a hash of it.
- Every database search includes the user's id, so nobody can open another person's invoices.
- Too many wrong passwords block more tries for 15 minutes.
- The database refuses the same invoice number twice in a financial year, even from two devices at once.
- People can delete their account and everything in it.

## Good to know

- A forgotten password cannot be reset yet, because the site does not send emails.
- The user picks the tax rate for each item. The site does not look up rates.
- It does not cover cess, reverse charge, exports or government e-invoicing.
- The example businesses and GSTINs are made up.
