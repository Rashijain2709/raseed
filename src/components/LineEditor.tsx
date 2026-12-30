import { lineTaxable, RATES, UNITS, type Errors, type Line } from '@/lib/invoice'
import { rupees } from '@/lib/money'
import Field from './Field'
import Select from './Select'

type Props = { line: Line; index: number; errors: Errors; onChange: (change: Partial<Line>) => void; onRemove?: () => void }

export default function LineEditor({ line, index, errors, onChange, onRemove }: Props) {
  const box = (key: 'description' | 'hsn' | 'quantity' | 'price' | 'discount', label: string, more = {}) => (
    <Field label={label} name={`lines.${index}.${key}`} value={line[key]} onChange={(value) => onChange({ [key]: value })} error={errors[`lines.${index}.${key}`]} {...more} />
  )
  return (
    <li className="border-t border-line pt-4 pb-5">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-bold">Item {index + 1}</h3>
        <p className="font-bold tabular-nums">{rupees(lineTaxable(line))}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <div className="col-span-2 sm:col-span-4">{box('description', 'What you sold', { required: true })}</div>
        <div className="col-span-2">{box('hsn', 'HSN or SAC code', { required: true, inputMode: 'numeric', maxLength: 8 })}</div>
        <div className="sm:col-span-1">{box('quantity', 'Quantity', { required: true, inputMode: 'decimal', maxLength: 10 })}</div>
        <div className="font-semibold sm:col-span-1">Unit<Select options={UNITS.map((unit) => ({ value: unit, label: unit }))} value={line.unit} label="Unit" onChange={(unit) => onChange({ unit })} /></div>
        <div className="sm:col-span-2">{box('price', 'Price of one', { required: true, inputMode: 'decimal', maxLength: 13 })}</div>
        <div className="sm:col-span-1">{box('discount', 'Less %', { inputMode: 'decimal', maxLength: 5 })}</div>
        <div className="font-semibold sm:col-span-1">GST<Select options={RATES.map((rate) => ({ value: rate, label: `${rate}%` }))} value={line.rate} label="GST rate" onChange={(rate) => onChange({ rate })} /></div>
      </div>
      {onRemove && <button type="button" className="text-btn mt-2" onClick={onRemove}>Remove item</button>}
    </li>
  )
}
