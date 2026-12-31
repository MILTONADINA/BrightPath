/** FR-019.b: "This fee replaces…", for fee structures and fee items alike. */
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { feeValue, replaceableBy, type useReplacementTargets } from './replacement-targets';

export function ReplacesSelect({ targets, category, exclude, value, onChange }: {
  targets: ReturnType<typeof useReplacementTargets>;
  category: string;
  exclude?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  if (targets.status === 'failed') {
    return (
      <Typography role="alert" color="error">
        The fees this one may replace could not be loaded. You need the fee drafting permission.
        <Button type="button" onClick={targets.retry}>Retry</Button>
      </Typography>
    );
  }
  return (
    <TextField
      select
      id="fee-replaces"
      label="This fee replaces…"
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      value={value}
      disabled={targets.status !== 'ready'}
      onChange={(event) => onChange(event.target.value)}
      helperText="Choose the old fee when this is a new price for the same fee."
    >
      <option value="">Nothing: it is a new fee</option>
      {replaceableBy({ id: exclude, category }, targets.fees).map((other) => (
        <option key={feeValue(other)} value={feeValue(other)}>
          {[other.name, other.gradeName, other.kind === 'item' ? 'fee item' : 'fee structure']
            .filter(Boolean)
            .join(' · ')}
        </option>
      ))}
    </TextField>
  );
}
