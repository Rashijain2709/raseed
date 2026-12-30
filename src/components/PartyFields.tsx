import type { Errors, Party } from '@/lib/invoice'
import { STATE_OPTIONS } from '@/lib/states'
import Field, { ErrorText, Label } from './Field'
import Select from './Select'

type Props = { party: Party; prefix: string; errors: Errors; onChange: (change: Partial<Party>) => void; gstinNeeded?: boolean }

/** The boxes that a business and a customer share. */
export default function PartyFields({ party, prefix, errors, onChange, gstinNeeded }: Props) {
  const stateError = errors[`${prefix}state`]
  return (
    <>
      <Field label="Name" name={`${prefix}name`} required value={party.name} onChange={(name) => onChange({ name })} error={errors[`${prefix}name`]} />
      <Field
        label={gstinNeeded ? 'GSTIN' : 'GSTIN, if they have one'}
        name={`${prefix}gstin`}
        required={gstinNeeded}
        placeholder="27ABCDE1234F1Z5"
        maxLength={15}
        value={party.gstin}
        onChange={(gstin) => onChange({ gstin: gstin.toUpperCase().replace(/\s/g, '') })}
        error={errors[`${prefix}gstin`]}
      />
      <Field label="Address" name={`${prefix}address`} required rows={2} value={party.address} onChange={(address) => onChange({ address })} error={errors[`${prefix}address`]} />
      <div className="font-semibold">
        <Label text="State" required />
        <Select options={STATE_OPTIONS} value={party.state} label="State" name={`${prefix}state`} onChange={(state) => onChange({ state })} error={stateError && `${prefix}state-error`} />
        <ErrorText id={`${prefix}state-error`} text={stateError} />
      </div>
    </>
  )
}
