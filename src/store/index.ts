import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import { today } from '@/lib/dates'
import { EMPTY_BUSINESS, type Business, type Invoice } from '@/lib/invoice'
import { openAccount } from './account'
import { sampleBusiness, sampleInvoices } from './sample'

const KEY = 'raseed'
const ACCOUNT_KEY = 'raseed-account' // the id of the account that is logged in here

export type Saved = { business: Business; sampleBusiness: boolean; invoices: Invoice[] }
export type AccountData = { id: string; email: string; business: Business | null; invoices: Invoice[] }

/** guest: saved in this browser. in: saved in the account. failed: the account could not be opened. */
type AccountState = { status: 'guest' | 'loading' | 'failed' | 'in'; email: string }
export type State = Saved & {
  account: AccountState
  deleted: { invoice: Invoice; index: number } | null
  saveFailed: boolean
  notice: string
}

const isInvoice = (value: Partial<Invoice> | null): value is Invoice =>
  Boolean(value && typeof value.id === 'string' && typeof value.number === 'string' && typeof value.date === 'string' && value.seller && value.customer && Array.isArray(value.lines))

/** Reads what is saved in this browser. */
export function load(): Saved {
  try {
    const text = localStorage.getItem(KEY)
    if (text) {
      const saved = JSON.parse(text) as Partial<Saved>
      return {
        business: { ...EMPTY_BUSINESS, ...saved.business },
        sampleBusiness: Boolean(saved.sampleBusiness),
        invoices: Array.isArray(saved.invoices) ? saved.invoices.filter(isInvoice) : [],
      }
    }
  } catch {
    // Storage is turned off or damaged, so start with the examples.
  }
  return { business: sampleBusiness, sampleBusiness: true, invoices: sampleInvoices(today()) }
}

/** After a copy to the account, only the invoices that could not be copied stay in this browser. */
export function keepInBrowser(saved: Saved, invoices: Invoice[]) {
  if (invoices.length) localStorage.setItem(KEY, JSON.stringify({ ...saved, invoices }))
  else localStorage.removeItem(KEY)
}

export function rememberAccount(id: string | null) {
  try {
    if (id) localStorage.setItem(ACCOUNT_KEY, id)
    else localStorage.removeItem(ACCOUNT_KEY)
  } catch {
    // Without storage, the person logs in again on the next visit.
  }
}

function hasAccount() {
  try { return Boolean(localStorage.getItem(ACCOUNT_KEY)) } catch { return false }
}

const NOTHING: Saved = { business: EMPTY_BUSINESS, sampleBusiness: false, invoices: [] }

function firstState(): State {
  const account = hasAccount()
  return { ...(account ? NOTHING : load()), account: { status: account ? 'loading' : 'guest', email: '' }, deleted: null, saveFailed: false, notice: '' }
}

const slice = createSlice({
  name: 'raseed',
  initialState: firstState,
  reducers: {
    invoiceSaved(state, { payload }: PayloadAction<Invoice>) {
      const index = state.invoices.findIndex((invoice) => invoice.id === payload.id)
      if (index < 0) state.invoices.unshift(payload)
      else state.invoices[index] = payload
    },
    invoiceDeleted(state, { payload }: PayloadAction<string>) {
      const index = state.invoices.findIndex((invoice) => invoice.id === payload)
      if (index >= 0) state.deleted = { invoice: state.invoices.splice(index, 1)[0], index }
    },
    deleteUndone(state) {
      if (state.deleted) state.invoices.splice(state.deleted.index, 0, state.deleted.invoice)
      state.deleted = null
    },
    deleteForgotten(state) { state.deleted = null },
    businessSaved(state, { payload }: PayloadAction<Business>) {
      state.business = payload
      state.sampleBusiness = false
    },
    samplesRemoved(state) {
      state.invoices = state.invoices.filter((invoice) => !invoice.sample)
      if (state.sampleBusiness) state.business = EMPTY_BUSINESS
      state.sampleBusiness = false
    },
    reloaded: (state) => ({ ...state, ...load(), deleted: null }),
    saveFailed(state, { payload }: PayloadAction<boolean>) { state.saveFailed = payload },
    noticed(state, { payload }: PayloadAction<string>) { state.notice = payload },

    accountLoading: (state) => ({ ...state, ...NOTHING, account: { status: 'loading' as const, email: '' }, deleted: null }),
    accountFailed(state) { state.account.status = 'failed' },
    accountOpened: (state, { payload }: PayloadAction<AccountData>) => ({
      ...state, business: { ...EMPTY_BUSINESS, ...payload.business }, sampleBusiness: false, invoices: payload.invoices, account: { status: 'in' as const, email: payload.email },
    }),
    accountClosed: (state) => ({ ...state, ...load(), account: { status: 'guest' as const, email: '' }, deleted: null }),
  },
})

export const {
  invoiceSaved, invoiceDeleted, deleteUndone, deleteForgotten, businessSaved, samplesRemoved, reloaded, saveFailed, noticed,
  accountLoading, accountFailed, accountOpened, accountClosed,
} = slice.actions

export function makeStore() {
  const store = configureStore({ reducer: slice.reducer })
  let last = store.getState()

  // A guest's invoices are kept in this browser after every change. An account's never are.
  store.subscribe(() => {
    const before = last
    last = store.getState()
    const { business, sampleBusiness, invoices, saveFailed: failed, account } = last
    if (account.status !== 'guest' || before.account.status !== 'guest') return
    if (business === before.business && invoices === before.invoices && sampleBusiness === before.sampleBusiness) return
    let nowFailed = false
    try {
      localStorage.setItem(KEY, JSON.stringify({ business, sampleBusiness, invoices }))
    } catch {
      nowFailed = true
    }
    if (nowFailed !== failed) store.dispatch(saveFailed(nowFailed))
  })
  return store
}

type Store = ReturnType<typeof makeStore>
export type AppDispatch = Store['dispatch']
export type Thunk<T> = (dispatch: AppDispatch, getState: () => State) => T
export const useApp = useSelector.withTypes<State>()
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()

/** Opens the account of a returning visitor, and keeps up with other tabs and devices. */
export function start(store: Store) {
  if (store.getState().account.status === 'loading') store.dispatch(openAccount())

  window.addEventListener('storage', (event) => {
    if (event.key === ACCOUNT_KEY) {
      // Another tab logged in or out.
      if (event.newValue) store.dispatch(openAccount())
      else store.dispatch(accountClosed())
    } else if (event.key === KEY && store.getState().account.status === 'guest') store.dispatch(reloaded())
  })

  let read = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || store.getState().account.status !== 'in' || Date.now() - read < 30_000) return
    read = Date.now()
    store.dispatch(openAccount({ quiet: true }))
  })
}
