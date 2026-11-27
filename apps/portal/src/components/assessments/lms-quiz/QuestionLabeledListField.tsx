import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import { nextEntryId, type LabeledEntry } from './question-payload';

interface QuestionLabeledListFieldProps {
  legend: string;
  path: string;
  idPrefix: string;
  entries: LabeledEntry[];
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (entries: LabeledEntry[]) => void;
}

/** Editable `{id, text}` list (options, matching sides). Ids are generated, never typed. */
export default function QuestionLabeledListField({
  legend,
  path,
  idPrefix,
  entries,
  min,
  max,
  disabled,
  onChange,
}: QuestionLabeledListFieldProps) {
  const setText = (index: number, text: string) =>
    onChange(entries.map((e, i) => (i === index ? { ...e, text } : e)));
  return (
    <Box component="fieldset" sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
      <Box component="legend" sx={{ px: 1, fontWeight: 600 }}>
        {legend} ({min}-{max}, required)
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {entries.map((entry, index) => (
          <Box key={entry.id} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <TextField
              required
              fullWidth
              size="small"
              label={`${legend} ${index + 1}`}
              value={entry.text}
              disabled={disabled}
              onChange={(e) => setText(index, e.target.value)}
              inputProps={{ 'data-path': `${path}[${index}].text`, maxLength: 1000 }}
            />
            <IconButton
              aria-label={`Remove ${legend.toLowerCase()} ${index + 1}`}
              disabled={disabled || entries.length <= min}
              onClick={() => onChange(entries.filter((_, i) => i !== index))}
              sx={{ minWidth: 48, minHeight: 48 }}
            >
              <DeleteIcon />
            </IconButton>
          </Box>
        ))}
        {entries.length >= max && (
          <Typography variant="caption">Maximum of {max} reached.</Typography>
        )}
        <Box>
          <Button
            size="small"
            disabled={disabled || entries.length >= max}
            onClick={() => onChange([...entries, { id: nextEntryId(idPrefix, entries), text: '' }])}
            sx={{ minHeight: 48 }}
          >
            Add {legend.toLowerCase()}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
