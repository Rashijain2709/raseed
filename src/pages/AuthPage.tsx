import { useRef, useState } from 'react'
import { Link, Navigate } from 'react-router'
import Field, { focusFirstError } from '@/components/Field'
import { ApiError, messageOf } from '@/lib/api'
import { useApp, useAppDispatch } from '@/store'
import { enter, guestWork } from '@/store/account'

export default function AuthPage({ mode }: { mode: 'signup' | 'login' }) {
  const status = useApp((state) => state.account.status)
  const dispatch = useAppDispatch()
  const form = useRef<HTMLFormElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [copy, setCopy] = useState(true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [mine] = useState(guestWork) // read once, so it stays while the copy runs

  if (status === 'in') return <Navigate to="/" replace />
  const signup = mode === 'signup'
  const count = mine.invoices.length

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    const found: Record<string, string> = {}
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = 'Enter a complete email address.'
    if (!password) found.password = 'Enter your password.'
    else if (signup && password.length < 8) found.password = 'Use at least 8 characters.'
    setErrors(found)
    if (Object.keys(found).length) return focusFirstError(form.current, found)
    setBusy(true)
    try {
      await dispatch(enter(mode, email.trim(), password, copy))
    } catch (error) {
      setErrors({ [(error instanceof ApiError && error.field) || 'form']: messageOf(error) })
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1>{signup ? 'Create an account' : 'Log in'}</h1>
      <p className="mt-1 mb-5 text-soft">{signup ? 'See your invoices on your phone and your computer.' : 'Open the invoices in your account.'}</p>
      <form ref={form} onSubmit={submit} noValidate className="panel space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={setEmail} error={errors.email} />
        <div>
          <Field label="Password" name="password" type={show ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} required maxLength={72} value={password} onChange={setPassword} error={errors.password} />
          <button type="button" className="text-btn mt-1" aria-pressed={show} onClick={() => setShow(!show)}>{show ? 'Hide password' : 'Show password'}</button>
          {signup && <p className="text-sm text-soft">Use at least 8 characters and keep it safe. A forgotten password cannot be reset yet.</p>}
        </div>
        {(count > 0 || mine.business) && (
          <label className="flex gap-3">
            <input type="checkbox" checked={copy} onChange={(event) => setCopy(event.target.checked)} className="mt-1 size-4 shrink-0 accent-brand" />
            {count ? `Move the ${count === 1 ? 'invoice' : `${count} invoices`} in this browser to my account` : 'Move my business details in this browser to my account'}
          </label>
        )}
        {errors.form && <p role="alert" className="font-semibold text-alert">{errors.form}</p>}
        <button type="submit" className="btn-main w-full" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
      </form>
      <p className="mt-4">
        {signup ? 'Already have an account?' : 'New here?'}{' '}
        <Link to={signup ? '/login' : '/signup'} className="text-btn">{signup ? 'Log in' : 'Create an account'}</Link>
      </p>
    </div>
  )
}
