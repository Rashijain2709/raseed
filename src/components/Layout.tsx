import { useEffect } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router'
import { deleteForgotten, noticed, useApp, useAppDispatch } from '@/store'
import { logOut, openAccount, orNotice, undoDelete } from '@/store/account'

const LINKS = [['/', 'Invoices'], ['/tax', 'Tax summary'], ['/business', 'My business']]

function Messages() {
  const { deleted, saveFailed, notice } = useApp((state) => state)
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (!deleted) return
    const timer = setTimeout(() => dispatch(deleteForgotten()), 8000)
    return () => clearTimeout(timer)
  }, [deleted, dispatch])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => dispatch(noticed('')), 10_000)
    return () => clearTimeout(timer)
  }, [notice, dispatch])

  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex flex-col items-center gap-2">
      {saveFailed && <p className="rounded-md bg-alert px-4 py-3 font-semibold text-white">This browser could not save your last change. Its storage may be full or turned off.</p>}
      {notice && (
        <p className="pointer-events-auto flex max-w-xl items-center gap-4 rounded-md bg-ink py-2 pr-2 pl-4 text-white shadow-lg">
          {notice}
          <button type="button" onClick={() => dispatch(noticed(''))} className="min-h-10 rounded bg-white/15 px-4 font-semibold hover:bg-white/25">Close</button>
        </p>
      )}
      {deleted && (
        <p className="pointer-events-auto flex items-center gap-4 rounded-md bg-ink py-2 pr-2 pl-4 text-white shadow-lg">
          {deleted.invoice.number} deleted
          <button type="button" onClick={() => dispatch(orNotice(undoDelete()))} className="min-h-10 rounded bg-white/15 px-4 font-semibold hover:bg-white/25">Undo</button>
        </p>
      )}
    </div>
  )
}

function Content() {
  const status = useApp((state) => state.account.status)
  const dispatch = useAppDispatch()
  if (status === 'loading') return <p role="status" className="py-20 text-center text-soft">Opening your invoices…</p>
  if (status === 'failed') {
    return (
      <div role="alert" className="py-20 text-center">
        <h1>Your account did not open</h1>
        <p className="mt-2 mb-6 text-soft">Your invoices are safe. Check your internet and try again.</p>
        <div className="flex justify-center gap-3">
          <button type="button" className="btn-main" onClick={() => dispatch(openAccount())}>Try again</button>
          <button type="button" className="btn-plain" onClick={() => dispatch(orNotice(logOut()))}>Log out</button>
        </div>
      </div>
    )
  }
  return <Outlet />
}

export default function Layout() {
  const status = useApp((state) => state.account.status)
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-x-6 px-4 pt-2 sm:px-6 sm:pt-0">
          <Link to="/" className="text-2xl font-bold">Raseed</Link>
          <Link to={status === 'in' ? '/account' : '/login'} className="rounded-md border border-white/50 px-3 py-1.5 font-semibold hover:bg-white/15 sm:order-last">{status === 'in' ? 'My account' : 'Log in'}</Link>
          <nav aria-label="Main" className="-mx-3 flex w-full sm:mr-0 sm:ml-auto sm:w-auto">
            {LINKS.map(([to, name]) => (
              <NavLink key={to} to={to} end className="border-b-4 border-transparent px-3 py-3 font-semibold whitespace-nowrap hover:border-white/50 aria-[current=page]:border-white">{name}</NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[88rem] flex-1 px-4 py-6 sm:px-6"><Content /></main>
      <footer className="mx-auto w-full max-w-[88rem] px-4 pb-8 text-sm text-soft sm:px-6">
        {status === 'guest' ? 'Your invoices are saved only in this browser.' : 'Your invoices are saved in your account.'} Check your tax rates with your accountant. Made by{' '}
        <a className="font-semibold text-ink underline underline-offset-3" href="https://rashi-jain-portfolio.vercel.app/">Rashi Jain</a>
      </footer>
      <Messages />
      {/* Every first page of a visit has the key "default", so tell them apart by address. */}
      <ScrollRestoration getKey={(location) => (location.key === 'default' ? location.pathname : location.key)} />
    </div>
  )
}
