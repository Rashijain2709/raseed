import { useId } from 'react'

type Props = {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  error?: string
  required?: boolean
  rows?: number // makes a box for longer text
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder' | 'maxLength' | 'inputMode' | 'type' | 'autoComplete'>

export const ErrorText = ({ id, text }: { id: string; text?: string }) =>
  text ? <span id={id} className="mt-0.5 block text-sm leading-snug font-semibold text-alert">{text}</span> : null

export const Label = ({ text, required }: { text: string; required?: boolean }) => <>{text}{required && <span className="text-alert"> *</span>}</>

export default function Field({ label, name, value, onChange, error, required, rows, ...rest }: Props) {
  const id = useId()
  const props = {
    className: 'field font-normal',
    'data-name': name,
    value,
    'aria-required': required,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? id : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
  }
  return (
    <label className="block font-semibold">
      <Label text={label} required={required} />
      {rows ? <textarea {...props} rows={rows} maxLength={rest.maxLength ?? 500} placeholder={rest.placeholder} /> : <input {...props} maxLength={120} autoComplete="off" {...rest} />}
      <ErrorText id={id} text={error} />
    </label>
  )
}

/** Moves to the first box with a problem, in the order they are on the page. */
export function focusFirstError(form: HTMLElement | null, errors: Record<string, string>) {
  const boxes = [...(form?.querySelectorAll<HTMLElement>('[data-name]') ?? [])]
  boxes.find((box) => errors[box.dataset.name!])?.focus()
}
