import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

export interface ReasonEntry {
  text: string;
  source_ref: string;
}

interface Props {
  reasons: ReasonEntry[];
  onChange: (next: ReasonEntry[]) => void;
  max: number;
  textMax: number;
  /** When set, every reason also needs a cited source (FR-016). */
  sourceMax?: number;
  disabled?: boolean;
}

/** Editable list of reasons; at least one is always present. */
export function ReasonListField({ reasons, onChange, max, textMax, sourceMax, disabled }: Props) {
  const update = (index: number, patch: Partial<ReasonEntry>) =>
    onChange(reasons.map((reason, i) => (i === index ? { ...reason, ...patch } : reason)));
  const remove = (index: number) => onChange(reasons.filter((_, i) => i !== index));

  return (
    <Stack spacing={1.5}>
      {reasons.map((reason, index) => (
        <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <TextField
            label={`Reason ${index + 1}`}
            value={reason.text}
            onChange={(event) => update(index, { text: event.target.value })}
            multiline
            minRows={2}
            inputProps={{ maxLength: textMax }}
            sx={{ flex: '1 1 260px' }}
            disabled={disabled}
            required
          />
          {sourceMax !== undefined && (
            <TextField
              label={`Source for reason ${index + 1}`}
              value={reason.source_ref}
              onChange={(event) => update(index, { source_ref: event.target.value })}
              inputProps={{ maxLength: sourceMax }}
              helperText="Document, minute or rule reference"
              sx={{ flex: '1 1 200px' }}
              disabled={disabled}
              required
            />
          )}
          {reasons.length > 1 && (
            <IconButton aria-label={`Remove reason ${index + 1}`} onClick={() => remove(index)} disabled={disabled}>
              <DeleteOutlineIcon />
            </IconButton>
          )}
        </Box>
      ))}
      {reasons.length < max && (
        <Box>
          <Button size="small" onClick={() => onChange([...reasons, { text: '', source_ref: '' }])} disabled={disabled}>
            Add another reason
          </Button>
        </Box>
      )}
    </Stack>
  );
}

export function reasonsComplete(reasons: ReasonEntry[], textMax: number, sourceMax?: number): boolean {
  return (
    reasons.length > 0 &&
    reasons.every((reason) => {
      const text = reason.text.trim();
      if (text.length === 0 || text.length > textMax) return false;
      if (sourceMax === undefined) return true;
      const source = reason.source_ref.trim();
      return source.length > 0 && source.length <= sourceMax;
    })
  );
}
