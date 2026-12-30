import { Link } from 'react-router'

export default function NotFound({ title = 'This page does not exist', text = 'The link may be old or typed wrongly.' }) {
  return (
    <div className="py-20 text-center">
      <h1>{title}</h1>
      <p className="mt-2 mb-6 text-soft">{text}</p>
      <Link to="/" className="btn-main">Go to invoices</Link>
    </div>
  )
}
