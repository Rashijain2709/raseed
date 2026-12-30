import { useEffect, useLayoutEffect, type RefObject } from 'react'

type Options = {
  open: boolean
  box: RefObject<HTMLElement | null> // what the panel opens from
  panel: RefObject<HTMLElement | null>
  onOutside: () => void
  width?: number // leave out to match the box
}

/** Shows a panel next to a box: below it, or above when there is no room. */
export function usePopover({ open, box, panel, onOutside, width }: Options) {
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      if (!box.current || !panel.current) return
      const rect = box.current.getBoundingClientRect()
      const { clientHeight, clientWidth } = document.documentElement
      const wide = Math.min(width ?? rect.width, clientWidth - 16)
      const height = panel.current.offsetHeight + 8
      const above = rect.bottom + height > clientHeight && rect.top > height
      // With no room on either side, it may cover the box, but it stays on the screen.
      const top = Math.max(8, Math.min(rect.bottom + 4, clientHeight - height))
      Object.assign(panel.current.style, {
        width: `${wide}px`,
        left: `${Math.max(8, Math.min(rect.left, clientWidth - wide - 8))}px`,
        // Fixed to the side nearest the box, so it stays close when its height changes.
        top: above ? 'auto' : `${top}px`,
        bottom: above ? `${clientHeight - rect.top + 4}px` : 'auto',
      })
    }
    // A popover is drawn above everything, so the board cannot cut it off.
    panel.current?.showPopover?.()
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, box, panel, width])

  useEffect(() => {
    if (!open) return
    const press = (event: PointerEvent) => {
      const target = event.target as Node
      if (box.current?.contains(target) || panel.current?.contains(target)) return
      // One click outside closes this panel, and leaves the window behind it open.
      if (target instanceof HTMLDialogElement) event.stopPropagation()
      onOutside()
    }
    document.addEventListener('pointerdown', press, true)
    return () => document.removeEventListener('pointerdown', press, true)
  }, [open, box, panel, onOutside])
}
