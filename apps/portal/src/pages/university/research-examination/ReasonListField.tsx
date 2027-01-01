import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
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
  /** The records a source is picked from; nothing is typed (FR-040). */
  sources?: { value: string; label: string }[];
  disabled?: boolean;
}

/** Editable list of reasons; at least one is always present. */
export function ReasonListField({ reasons, onChange, max, textMax, sourceMax, sources = [], disabled }: Props) {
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
              select
              label={`Source for reason ${index + 1}`}
              value={reason.source_ref}
              onChange={(event) => update(index, { source_ref: event.target.value })}
              helperText={
                sources.length ? 'The stored record this reason rests on' : 'No record to cite yet'
              }
              sx={{ flex: '1 1 200px' }}
              disabled={disabled}
              required
            >
              {sources.map((source) => (
                <MenuItem key={source.value} value={source.value}>
                  {source.label}
                </MenuItem>
              ))}
            </TextField>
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
