import { useCallback, useId, useRef, useState } from 'react'
import { usePopover } from './usePopover'

type Props<T extends string | number> = {
  options: { value: T; label: string }[]
  value: T
  label: string
  onChange: (value: T) => void
  name?: string
  error?: string // the id of the error message
  placeholder?: string
}

function Arrow({ up = false, className = '' }: { up?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`pointer-events-none shrink-0 fill-none stroke-current stroke-2 ${className}`}>
      <path d={up ? 'm3 10.5 5-5 5 5' : 'm3 5.5 5 5 5-5'} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const scrollToRow = (row: HTMLElement | null) => row?.scrollIntoView?.({ block: 'nearest' })

/** A dropdown you can type in. It opens below the box, or above when there is no room. */
export default function Select<T extends string | number>({ options, value, label, onChange, name, error, placeholder = 'Choose' }: Props<T>) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [active, setActive] = useState(0) // the row that Enter will choose

  const matches = options.filter((option) => option.label.toLowerCase().includes(search.trim().toLowerCase()))

  const chosen = options.find((option) => option.value === value)?.label ?? ''

  const show = (typed = '') => {
    setSearch(typed)
    setActive(typed ? 0 : Math.max(0, options.findIndex((option) => option.value === value)))
    setOpen(true)
  }
  const choose = (next: T) => {
    setOpen(false)
    if (next !== value) onChange(next)
  }

  usePopover({ open, box: input, panel: list, onOutside: useCallback(() => setOpen(false), []) })

  const onKeyDown = (event: React.KeyboardEvent) => {
    const { key } = event
    if (!open) {
      const typed = key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey
      if (!typed && !['ArrowDown', 'ArrowUp', 'Enter'].includes(key)) return
      event.preventDefault()
      return show(typed ? key.trim() : '')
    }
    if (key === 'Tab') return setOpen(false)
    if (!['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(key)) return
    event.preventDefault()
    if (key === 'Escape') setOpen(false)
    else if (key === 'Enter') { if (matches[active]) choose(matches[active].value) }
    else if (matches.length) setActive((active + (key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length)
  }

  return (
    <div className="relative mt-1 font-normal">
      <input
        ref={input}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && matches[active] ? `${id}-${matches[active].value}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        readOnly={!open}
        data-name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error}
        value={open ? search : chosen}
        placeholder={chosen || placeholder}
        // On a phone, a short list does not need the keyboard.
        onPointerDown={(event) => { event.currentTarget.inputMode = event.pointerType === 'touch' && options.length < 12 ? 'none' : 'text' }}
        onClick={() => { if (!open) show(); else if (!search) setOpen(false) }}
        onChange={(event) => { setSearch(event.target.value); setActive(0) }}
        onKeyDown={onKeyDown}
        className={`field mt-0 truncate pr-9 ${open ? 'cursor-text' : 'cursor-pointer'}`}
      />
      <Arrow className="absolute top-1/2 right-3 size-4 -translate-y-1/2" />

      {open && (
        <div
          ref={list}
          popover="manual"
          onMouseDown={(event) => event.preventDefault()} // keeps the cursor in the box
          className="fixed inset-auto m-0 overflow-hidden rounded-md bg-white p-0 text-sm font-normal text-ink shadow-[0_1px_10px_rgb(0_0_0/0.18)]"
        >
          <div className="flex justify-center py-1.5 text-closed"><Arrow up className="size-3" /></div>
          <ul id={`${id}-list`} role="listbox" aria-label={label} className="max-h-60 overflow-y-auto border-y border-line/60 bg-paper/40">
            {matches.map((option, index) => (
              <li
                key={option.value}
                id={`${id}-${option.value}`}
                ref={index === active ? scrollToRow : undefined}
                role="option"
                aria-selected={option.value === value}
                onClick={() => choose(option.value)}
                onMouseMove={() => setActive(index)}
                className={`flex min-h-8 cursor-pointer items-center px-3 pointer-coarse:min-h-11 ${index === active ? 'bg-line/60' : ''} ${option.value === value ? 'font-semibold' : ''}`}
              >
                {option.label}
              </li>
            ))}
          </ul>
          {matches.length === 0 && <p role="status" className="px-3 py-2 text-center text-soft">Nothing found</p>}
          <div className="flex justify-center py-1.5 text-closed"><Arrow className="size-3" /></div>
        </div>
      )}
    </div>
  )
}
