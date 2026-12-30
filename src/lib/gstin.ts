import { STATES } from './states'

const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const SHAPE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

/** The last character of a GSTIN is worked out from the first 14, so a typing mistake can be found. */
export function checkCharacter(first14: string): string {
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const product = CHARS.indexOf(first14[i]) * (i % 2 ? 2 : 1)
    sum += Math.floor(product / 36) + (product % 36)
  }
  return CHARS[(36 - (sum % 36)) % 36]
}

/** Says what is wrong with a GSTIN, or gives undefined when it is fine. */
export function gstinError(gstin: string, state: string): string | undefined {
  if (gstin.length !== 15) return 'A GSTIN has 15 characters.'
  if (!SHAPE.test(gstin) || !STATES[gstin.slice(0, 2)]) return 'This is not a GSTIN. It looks like 27ABCDE1234F1Z5.'
  if (checkCharacter(gstin) !== gstin[14]) return 'This GSTIN has a typing mistake. Check each character.'
  if (state && gstin.slice(0, 2) !== state) return `This GSTIN belongs to ${STATES[gstin.slice(0, 2)]}, not ${STATES[state]}.`
}
