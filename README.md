# Raseed

Make GST invoices in the browser, download them as PDF, and see the tax for each month. It works in India's tax rules and needs no sign-up.

## What it does

- Splits the tax into CGST and SGST (or UTGST) for the same state, and IGST for a different state
- Shows the invoice on A4 paper while you type
- Downloads a real PDF, with page breaks, Hindi text and the ₹ sign
- Finds typing mistakes in a GSTIN by working out its last character
- Adds a UPI QR code with the exact amount to pay
- Numbers invoices in order and starts again each financial year
- Keeps a list of paid, unpaid and overdue invoices
- Adds up the tax for a month and downloads it as CSV

## Built with

React, TypeScript, Redux Toolkit, React Router, Tailwind CSS, React PDF, Vite and Vitest.

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests and `npm run build` makes the finished site.

## How it is made

- `src/lib/invoice.ts` has the tax sums. Money is counted in paise as whole numbers, so no amount is lost to rounding inside the computer.
- `src/lib/gstin.ts` checks a GSTIN.
- `src/lib/pdf.tsx` draws the PDF. It loads only when someone downloads an invoice, so the site opens fast.
- `src/store` holds the invoices and saves them in the browser. Nothing is sent to a server.

## Good to know

- The user picks the tax rate for each item. The site does not look up rates.
- It does not cover cess, reverse charge, exports or government e-invoicing.
- The example businesses and GSTINs are made up.
