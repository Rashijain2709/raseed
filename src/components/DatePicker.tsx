import { useCallback, useEffect, useRef, useState } from 'react'
import { addDays, addMonths, calendarDays, monthStart, numbers, showDate, today } from '@/lib/dates'
import { usePopover } from './usePopover'

type Props = {
  name: string
  label: string
  value: string // "YYYY-MM-DD", or "" for no date
  onChange: (date: string) => void
  max?: string // later days cannot be chosen
  clearable?: boolean
  error?: string // the id of the error message
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }


const monthName = (date: string) => new Intl.DateTimeFormat('en-IN', { month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))

export default function DatePicker({ name, label, value, onChange, max, clearable = false, error }: Props) {
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(value) // saved only when Done is pressed
  const [day, setDay] = useState(value || today()) // the day the arrow keys are on
  const [view, setView] = useState<'days' | 'months' | 'years'>('days')

  const month = monthStart(day)
  const year = Number(day.slice(0, 4))
  const firstYear = year - (year % 16)
  const tooLate = (date: string) => Boolean(max && date > max)
  const goTo = (date: string) => setDay(tooLate(date) ? max! : date)

  const step = view === 'days' ? 1 : view === 'months' ? 12 : 192
  const nextStart = view === 'days' ? addMonths(month, 1) : view === 'months' ? `${year + 1}-01-01` : `${firstYear + 16}-01-01`

  const show = () => {
    setPicked(value)
    setDay(value || today())
    setView('days')
    setOpen(true)
  }
  const close = () => {
    setOpen(false)
    button.current?.focus()
  }
  const save = (date: string) => {
    onChange(date)
    close()
  }

  usePopover({ open, box: button, panel, onOutside: useCallback(() => setOpen(false), []), width: 304 })

  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>('[data-current]')?.focus({ preventScroll: true })
  }, [open])

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    }
    if (view !== 'days' || !(event.key in STEPS) || !(event.target as HTMLElement).dataset.day) return
    event.preventDefault()
    const next = addDays(day, STEPS[event.key])
    if (tooLate(next)) return
    setDay(next)
    requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus())
  }

  const arrow = (direction: -1 | 1) => (
    <button
      type="button"
      aria-label={direction < 0 ? 'Previous' : 'Next'}
      disabled={direction > 0 && tooLate(nextStart)}
      onClick={() => goTo(addMonths(month, direction * step))}
      className="grid size-9 place-items-center rounded-full text-soft hover:bg-paper disabled:opacity-30"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 fill-none stroke-current stroke-2"><path d={direction < 0 ? 'm10 3-5 5 5 5' : 'm6 3 5 5-5 5'} strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
  )

  const cell = (selected: boolean, current: boolean) =>
    `rounded-lg text-sm transition-colors disabled:pointer-events-none disabled:text-closed/60 ${
      selected ? 'bg-brand font-semibold text-white' : `hover:bg-paper ${current ? 'border border-line font-semibold' : ''}`
    }`

  const title = 'rounded-md px-2 py-1 font-semibold hover:bg-paper'

  return (
    <>
      <button
        ref={button}
        type="button"
        data-name={name}
        aria-label={`${label}: ${value ? showDate(value, true) : 'no date'}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={error}
        onClick={() => (open ? close() : show())}
        className={`field flex items-center justify-between gap-2 text-left font-normal ${error ? 'border-alert outline-alert' : ''}`}
      >
        {value ? numbers(value) : <span className="text-soft">Pick a date</span>}
        <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 shrink-0 fill-none stroke-soft stroke-[1.6]"><path d="M3 5.5h14v11H3zM3 9h14M6.5 3v4M13.5 3v4" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>

      {open && (
        <div
          ref={panel}
          popover="manual"
          role="dialog"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="fixed inset-auto m-0 rounded-lg border border-line bg-white p-4 text-base font-normal text-ink shadow-xl"
        >
          <div className="mb-3 flex items-center justify-between">
            {arrow(-1)}
            {view === 'years' ? (
              <span className="px-2 py-1 font-semibold">{firstYear} to {firstYear + 15}</span>
            ) : (
              <div className="flex gap-1">
                {view === 'days' && <button type="button" className={title} onClick={() => setView('months')}>{monthName(month)}</button>}
                <button type="button" className={title} onClick={() => setView('years')}>{year}</button>
              </div>
            )}
            {arrow(1)}
          </div>

          {view === 'days' && (
            <div className="grid grid-cols-7 justify-items-center gap-y-1">
              {WEEKDAYS.map((weekday) => <span key={weekday} aria-hidden="true" className="py-1 text-xs font-semibold text-soft">{weekday}</span>)}
              {calendarDays(month).map((date) => (
                <button
                  key={date}
                  type="button"
                  data-day={date}
                  data-current={date === day || undefined}
                  tabIndex={date === day ? 0 : -1}
                  disabled={monthStart(date) !== month || tooLate(date)}
                  aria-label={showDate(date, true)}
                  aria-pressed={date === picked}
                  onClick={() => { setPicked(date); setDay(date) }}
                  className={`size-9 ${cell(date === picked, date === today())}`}
                >
                  {Number(date.slice(8))}
                </button>
              ))}
            </div>
          )}

          {view === 'months' && (
            <div className="grid grid-cols-4 gap-2">
              {MONTHS.map((text, index) => {
                const start = `${year}-${String(index + 1).padStart(2, '0')}-01`
                return (
                  <button key={text} type="button" disabled={tooLate(start)} onClick={() => { goTo(start); setView('days') }} className={`h-10 ${cell(Boolean(picked) && monthStart(picked) === start, monthStart(today()) === start)}`}>
                    {text}
                  </button>
                )
              })}
            </div>
          )}

          {view === 'years' && (
            <div className="grid grid-cols-4 gap-2">
              {Array.from({ length: 16 }, (_, index) => firstYear + index).map((option) => (
                <button key={option} type="button" disabled={tooLate(`${option}-01-01`)} onClick={() => { goTo(`${option}${month.slice(4)}`); setView('months') }} className={`h-10 ${cell(picked.startsWith(`${option}-`), today().startsWith(`${option}-`))}`}>
                  {option}
                </button>
              ))}
            </div>
          )}

          <div className="mt-3 flex items-center border-t border-line pt-3 text-sm font-semibold">
            <button type="button" className="mr-auto min-h-9 rounded-md px-2 hover:bg-paper" onClick={() => { setPicked(today()); setDay(today()); setView('days') }}>Today</button>
            {clearable && <button type="button" className="min-h-9 rounded-md px-3 text-brand hover:bg-paper" onClick={() => save('')}>Clear</button>}
            <button type="button" className="min-h-9 rounded-md bg-brand px-4 text-white hover:bg-brand-dark" onClick={() => (picked ? save(picked) : close())}>Done</button>
          </div>
        </div>
      )}
    </>
  )
}
