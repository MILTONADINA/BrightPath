/**
 * US-07.6 measurement fields: protocol and unit come only from pickers fed by
 * the approved-protocol registry. There is no free unit, dosage or protocol
 * entry, and the software never pre-fills a measured value.
 */
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import type { ScreeningProtocolOption } from '@/hooks/clinical/useClinicalScreening';
import { protocolKeyOf, findProtocol, isValueValid } from './ScreeningMeasurementFields.helpers';

export interface MeasurementDraft {
  protocolKey: string;
  unit: string;
  value: string;
}

const MEASUREMENT_MESSAGES = {
  protocolLabel: 'Approved protocol',
  protocolHelp: 'Only protocols approved for your school are listed.',
  protocolUnavailable:
    'No approved screening protocols are available, so nothing can be recorded yet.',
  unitLabel: 'Unit',
  unitHelp: 'Units accepted by the chosen protocol version.',
  valueLabel: 'Measured value',
  valueHelp: 'Enter the value you measured, up to 4 decimal places.',
  valueInvalid: 'Enter a number with up to 4 decimal places.',
} as const;

interface Props {
  idPrefix: string;
  options: readonly ScreeningProtocolOption[];
  available: boolean;
  draft: MeasurementDraft;
  onChange: (next: MeasurementDraft) => void;
  disabled: boolean;
}

export function ScreeningMeasurementFields({
  idPrefix,
  options,
  available,
  draft,
  onChange,
  disabled,
}: Props) {
  const M = MEASUREMENT_MESSAGES;
  const protocol = findProtocol(options, draft.protocolKey);
  const units = protocol?.units ?? [];
  const valueBad = draft.value !== '' && !isValueValid(draft.value);
  return (
    <>
      <TextField
        select
        id={`${idPrefix}-protocol`}
        label={M.protocolLabel}
        value={draft.protocolKey}
        // A new protocol clears the unit: a unit is valid only for its protocol version.
        onChange={(e) => onChange({ ...draft, protocolKey: e.target.value, unit: '' })}
        helperText={available ? M.protocolHelp : M.protocolUnavailable}
        error={!available}
        disabled={disabled || !available}
        required
        fullWidth
        margin="normal"
        SelectProps={{ inputProps: { 'data-testid': `${idPrefix}-protocol` } }}
      >
        {options.map((p) => (
          <MenuItem key={protocolKeyOf(p)} value={protocolKeyOf(p)}>
            {p.label} (version {p.protocol_version})
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        id={`${idPrefix}-unit`}
        label={M.unitLabel}
        value={draft.unit}
        onChange={(e) => onChange({ ...draft, unit: e.target.value })}
        helperText={M.unitHelp}
        disabled={disabled || !protocol}
        required
        fullWidth
        margin="normal"
        SelectProps={{ inputProps: { 'data-testid': `${idPrefix}-unit` } }}
      >
        {units.map((u) => (
          <MenuItem key={u} value={u}>
            {u}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        id={`${idPrefix}-value`}
        label={M.valueLabel}
        value={draft.value}
        onChange={(e) => onChange({ ...draft, value: e.target.value })}
        helperText={valueBad ? M.valueInvalid : M.valueHelp}
        error={valueBad}
        disabled={disabled || !protocol}
        required
        fullWidth
        margin="normal"
        inputProps={{ inputMode: 'decimal', autoComplete: 'off' }}
      />
    </>
  );
}
