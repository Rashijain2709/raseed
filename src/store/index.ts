import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import { today } from '@/lib/dates'
import { EMPTY_BUSINESS, type Business, type Invoice } from '@/lib/invoice'
import { sampleBusiness, sampleInvoices } from './sample'

const KEY = 'raseed'

type Saved = { business: Business; sampleBusiness: boolean; invoices: Invoice[] }
type State = Saved & { deleted: { invoice: Invoice; index: number } | null; saveFailed: boolean }

const isInvoice = (value: Partial<Invoice> | null): value is Invoice =>
  Boolean(value && typeof value.id === 'string' && typeof value.number === 'string' && typeof value.date === 'string' && value.seller && value.customer && Array.isArray(value.lines))

function load(): Saved {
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

const slice = createSlice({
  name: 'raseed',
  initialState: (): State => ({ ...load(), deleted: null, saveFailed: false }),
  reducers: {
    invoiceSaved(state, { payload }: PayloadAction<Invoice>) {
      const index = state.invoices.findIndex((invoice) => invoice.id === payload.id)
      if (index < 0) state.invoices.unshift(payload)
      else state.invoices[index] = payload
    },
    paidChanged(state, { payload }: PayloadAction<{ id: string; paid: boolean }>) {
      const invoice = state.invoices.find((item) => item.id === payload.id)
      if (invoice) invoice.paid = payload.paid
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
  },
})

export const { invoiceSaved, paidChanged, invoiceDeleted, deleteUndone, deleteForgotten, businessSaved, samplesRemoved, reloaded, saveFailed } = slice.actions

export function makeStore() {
  const store = configureStore({ reducer: slice.reducer })
  let last = store.getState()

  // Keep a copy in this browser after every change. Nothing is sent to a server.
  store.subscribe(() => {
    const { business, sampleBusiness, invoices, saveFailed: failed } = store.getState()
    if (business === last.business && invoices === last.invoices && sampleBusiness === last.sampleBusiness) return
    last = store.getState()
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
export const useApp = useSelector.withTypes<State>()
export const useAppDispatch = useDispatch.withTypes<Store['dispatch']>()
/** Another tab changed the invoices, so read them again. */
export const followOtherTabs = (store: Store) => window.addEventListener('storage', (event) => { if (event.key === KEY) store.dispatch(reloaded()) })
