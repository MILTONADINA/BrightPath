/**
 * Exact-literal confirmation (feature 36 UX): the subject's literal must be
 * typed exactly. A plain text field, so it stays keyboard-accessible and is
 * named for screen readers; paste is allowed (assistive input).
 */
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { literalMatches } from './lifecycle-screen-shared';

interface ExactLiteralConfirmProps {
  id: string;
  literal: string;
  instruction: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export default function ExactLiteralConfirm({
  id,
  literal,
  instruction,
  value,
  onChange,
  disabled,
}: ExactLiteralConfirmProps) {
  const touched = value.length > 0;
  const ok = literalMatches(value, literal);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography id={`${id}-instruction`} variant="body2">
        {instruction}
      </Typography>
      <Typography variant="body2" component="p" sx={{ fontWeight: 600 }}>
        {literal}
      </Typography>
      <TextField
        id={id}
        label="Confirmation"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        autoComplete="off"
        inputProps={{ 'aria-describedby': `${id}-instruction`, spellCheck: false }}
        error={touched && !ok}
        helperText={touched && !ok ? 'The text does not match exactly.' : ' '}
        fullWidth
      />
    </Box>
  );
}
