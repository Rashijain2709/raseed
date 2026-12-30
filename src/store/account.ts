import { ApiError, call, messageOf } from '@/lib/api'
import type { Business, Invoice } from '@/lib/invoice'
import {
  accountClosed, accountFailed, accountLoading, accountOpened, businessSaved, deleteUndone, invoiceDeleted, invoiceSaved, keepInBrowser, load, noticed, rememberAccount,
  type AccountData, type Thunk,
} from '.'

/** Reads the account from the server. `quiet` brings in changes from other devices without a loading page. */
export const openAccount = ({ quiet = false } = {}): Thunk<Promise<void>> => async (dispatch, getState) => {
  if (!quiet) dispatch(accountLoading())
  const before = getState()
  try {
    const data = await call<AccountData>('GET', '/data')
    const now = getState()
    // Something was saved while this was on its way, so it may already be old.
    if (quiet && (now.invoices !== before.invoices || now.business !== before.business || now.account !== before.account)) return
    rememberAccount(data.id)
    dispatch(accountOpened(data))
  } catch (error) {
    if (quiet) return
    if (!(error instanceof ApiError) || error.status !== 401) return void dispatch(accountFailed())
    rememberAccount(null)
    dispatch(accountClosed())
    dispatch(noticed(error.message))
  }
}

/** What a guest made here. The examples are left out. */
export function guestWork() {
  const saved = load()
  return { saved, business: saved.sampleBusiness || !saved.business.name ? null : saved.business, invoices: saved.invoices.filter((invoice) => !invoice.sample) }
}

/** Signs up or logs in, and can copy the guest's invoices. Throws when the email or password is refused. */
export const enter = (mode: 'signup' | 'login', email: string, password: string, copy: boolean): Thunk<Promise<void>> => async (dispatch) => {
  const { id } = await call<{ id: string }>('POST', `/auth/${mode}`, { email, password })
  const { saved, business, invoices } = guestWork()
  if (copy && (business || invoices.length)) {
    try {
      const { skipped } = await call<{ skipped: string[] }>('POST', '/import', { business, invoices: invoices.map(({ sample: _, ...invoice }) => invoice) })
      keepInBrowser(saved, invoices.filter((invoice) => skipped.includes(invoice.id)))
      if (skipped.length) dispatch(noticed(`${skipped.length} not copied, because your account already uses the same invoice number. Log out to see ${skipped.length === 1 ? 'it' : 'them'}.`))
    } catch {
      dispatch(noticed('You are logged in, but the invoices from this browser were not copied. They are still here when you log out.'))
    }
  }
  rememberAccount(id)
  await dispatch(openAccount())
}

export const logOut = (): Thunk<Promise<void>> => async (dispatch) => {
  await call('POST', '/auth/logout')
  rememberAccount(null)
  dispatch(accountClosed())
}

export const deleteAccount = (password: string): Thunk<Promise<void>> => async (dispatch) => {
  await call('POST', '/auth/delete', { password })
  rememberAccount(null)
  dispatch(accountClosed())
}

// These change the account first and the screen second, so the screen never shows something that was not saved.
const send = (method: string, path: string, body?: unknown): Thunk<Promise<void>> => async (_dispatch, getState) => {
  if (getState().account.status === 'in') await call(method, path, body)
}

export const saveInvoice = (invoice: Invoice): Thunk<Promise<void>> => async (dispatch) => {
  await dispatch(send('PUT', `/invoices/${invoice.id}`, invoice))
  dispatch(invoiceSaved(invoice))
}

export const saveBusiness = (business: Business): Thunk<Promise<void>> => async (dispatch) => {
  await dispatch(send('PUT', '/business', business))
  dispatch(businessSaved(business))
}

export const deleteInvoice = (id: string): Thunk<Promise<void>> => async (dispatch) => {
  await dispatch(send('DELETE', `/invoices/${id}`))
  dispatch(invoiceDeleted(id))
}

export const undoDelete = (): Thunk<Promise<void>> => async (dispatch, getState) => {
  const { deleted } = getState()
  if (!deleted) return
  await dispatch(send('PUT', `/invoices/${deleted.invoice.id}`, deleted.invoice))
  if (getState().deleted === deleted) dispatch(deleteUndone())
  else dispatch(invoiceSaved(deleted.invoice)) // the Undo button timed out while saving
}

/** Runs a change from a page that has no place of its own for an error message. */
export const orNotice = (change: Thunk<Promise<void>>): Thunk<Promise<boolean>> => async (dispatch) => {
  try {
    await dispatch(change)
    return true
  } catch (error) {
    dispatch(noticed(messageOf(error)))
    return false
  }
}
