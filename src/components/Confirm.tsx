import { useEffect, useRef } from 'react'

type Props = { title: string; text: string; yes: string; no: string; onYes: () => void; onNo: () => void }

export default function Confirm({ title, text, yes, no, onYes, onNo }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      onCancel={(event) => { event.preventDefault(); onNo() }}
      onClick={(event) => { if (event.target === dialog.current) onNo() }}
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-lg bg-white text-ink"
    >
      <div className="p-6">
        <h2 id="confirm-title">{title}</h2>
        <p className="mt-1 mb-5">{text}</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-main" onClick={onNo}>{no}</button>
          <button type="button" className="btn-plain" onClick={onYes}>{yes}</button>
        </div>
      </div>
    </dialog>
  )
}
