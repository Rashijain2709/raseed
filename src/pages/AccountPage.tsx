import { useState } from 'react'
import { Navigate } from 'react-router'
import Field from '@/components/Field'
import { messageOf } from '@/lib/api'
import { useApp, useAppDispatch } from '@/store'
import { deleteAccount, logOut, orNotice } from '@/store/account'

export default function AccountPage() {
  const { account, invoices } = useApp((state) => state)
  const dispatch = useAppDispatch()
  const [deleting, setDeleting] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (account.status !== 'in') return <Navigate to="/login" replace />

  const remove = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!password) return setError('Enter your password.')
    setBusy(true)
    try {
      await dispatch(deleteAccount(password))
    } catch (problem) {
      setError(messageOf(problem))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <h1>My account</h1>
      <section className="panel">
        <p className="text-soft">Logged in as</p>
        <p className="mb-4 font-semibold break-words">{account.email}</p>
        <button type="button" className="btn-main" onClick={() => dispatch(orNotice(logOut()))}>Log out</button>
      </section>
      <section className="panel">
        <h2>Delete my account</h2>
        <p className="mt-1 mb-4">This deletes your login, your business details and {invoices.length === 1 ? 'your 1 invoice' : `all ${invoices.length} invoices`} for good. Download the PDFs you need first.</p>
        {deleting ? (
          <form onSubmit={remove} noValidate className="space-y-4">
            <Field label="Your password" name="password" type="password" autoComplete="current-password" required maxLength={72} value={password} onChange={(value) => { setPassword(value); setError('') }} error={error} />
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="btn-main" disabled={busy}>Delete for good</button>
              <button type="button" className="btn-plain" onClick={() => { setDeleting(false); setPassword(''); setError('') }}>Keep my account</button>
            </div>
          </form>
        ) : <button type="button" className="btn-plain" onClick={() => setDeleting(true)}>Delete my account</button>}
      </section>
    </div>
  )
}
