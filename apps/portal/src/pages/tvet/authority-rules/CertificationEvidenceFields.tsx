/** How one kind of evidence is shown in a certification rule: terms, a score, or not at all. */
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import type { Evidence } from './certificationEvidence';

export function EvidenceFields({
  name,
  value,
  terms,
  onChange,
}: {
  name: 'Theory' | 'Practical';
  value: Evidence;
  terms: { term: string; label: string }[];
  onChange: (value: Evidence) => void;
}) {
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      <TextField
        select
        label={`${name} is shown by`}
        value={value.mode}
        onChange={(e) => onChange({ ...value, mode: e.target.value as Evidence['mode'] })}
      >
        <MenuItem value="none">Not part of the rule</MenuItem>
        <MenuItem value="terms">Result terms</MenuItem>
        <MenuItem value="score">A score</MenuItem>
      </TextField>
      {value.mode === 'terms' && (
        <TextField
          select
          label={`${name} result terms`}
          value={value.terms}
          slotProps={{ select: { multiple: true } }}
          onChange={(e) => onChange({ ...value, terms: e.target.value as unknown as string[] })}
        >
          {terms.map((t) => (
            <MenuItem key={t.term} value={t.term}>
              {t.label}
            </MenuItem>
          ))}
        </TextField>
      )}
      {value.mode === 'score' && (
        <>
          <TextField
            label={`${name} lowest passing score`}
            value={value.minimum}
            onChange={(e) => onChange({ ...value, minimum: e.target.value })}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
          <TextField
            label={`${name} highest score`}
            value={value.maximum}
            onChange={(e) => onChange({ ...value, maximum: e.target.value })}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
        </>
      )}
    </Box>
  );
}
