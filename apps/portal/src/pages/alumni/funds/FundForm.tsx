import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';

export function FundForm({ initial, submitLabel, busy, onSubmit }: {
  initial?: { purpose_ref: string; currency: string };
  submitLabel: string;
  busy: boolean;
  onSubmit: (values: { purpose_ref: string; currency: string }) => void;
}) {
  const [purpose, setPurpose] = useState(initial?.purpose_ref ?? '');
  const [currency, setCurrency] = useState(initial?.currency ?? '');
  const valid = purpose.trim().length > 0 && /^[A-Z]{3}$/.test(currency);
  return (
    <Box component="form" sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit({ purpose_ref: purpose.trim(), currency });
      }}>
      <TextField label="Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 200 } }} sx={{ minWidth: 260 }} />
      <TextField label="Currency (ISO 4217)" value={currency}
        onChange={(e) => setCurrency(e.target.value.toUpperCase().slice(0, 3))} sx={{ width: 180 }} />
      <Button type="submit" variant="contained" disabled={busy || !valid} sx={{ minHeight: 48 }}>
        {submitLabel}
      </Button>
    </Box>
  );
}
