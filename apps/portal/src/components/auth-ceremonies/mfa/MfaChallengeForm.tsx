/**
 * US-05.4 challenge step: one labelled 6-digit input, paste allowed, submit by
 * Enter or button, and every error announced in a live region that is always
 * present in the DOM (so assistive technology hears each new message).
 *
 * The code is sent once to the BFF and cleared from state after every answer;
 * it is never logged, stored or echoed.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import { MFA_MESSAGES } from './mfa-messages';
import { normaliseTotpCode } from './MfaChallengeForm.helpers';

interface Props {
  busy: boolean;
  disabled?: boolean;
  /** Current error text (already mapped by code); null when none. */
  error: string | null;
  submitLabel?: string;
  onSubmit: (code: string) => Promise<boolean>;
}

export function MfaChallengeForm({ busy, disabled = false, error, submitLabel, onSubmit }: Props) {
  const [code, setCode] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (error && !busy) inputRef.current?.focus(); }, [error, busy]);
  const id = useId();
  const inputId = `${id}-code`;
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || disabled || code.length !== 6) return;
    const ok = await onSubmit(code);
    if (ok) setCode('');
  };

  return (
    <Box component="form" noValidate onSubmit={(e) => void submit(e)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <TextField
        inputRef={inputRef}
        id={inputId}
        label={MFA_MESSAGES.codeLabel}
        value={code}
        onChange={(e) => setCode(normaliseTotpCode(e.target.value))}
        onPaste={(e) => {
          e.preventDefault();
          setCode(normaliseTotpCode(e.clipboardData.getData('text')));
        }}
        autoComplete="one-time-code"
        required
        disabled={disabled}
        error={Boolean(error)}
        helperText={MFA_MESSAGES.codeHelp}
        slotProps={{
          htmlInput: {
            inputMode: 'numeric',
            pattern: '[0-9]{6}',
            maxLength: 12,
            'aria-describedby': `${helpId} ${errorId}`,
            'aria-invalid': Boolean(error),
          },
          formHelperText: { id: helpId },
        }}
        sx={{ maxWidth: 320 }}
      />
      <Box
        id={errorId}
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        sx={{ color: 'error.main', minHeight: '1.5em', fontSize: '0.875rem' }}
      >
        {error ?? ''}
      </Box>
      <Button
        type="submit"
        variant="contained"
        disabled={busy || disabled || code.length !== 6}
        sx={{ alignSelf: 'flex-start', minHeight: 48, minWidth: 48 }}
      >
        {busy && <CircularProgress size={16} sx={{ mr: 1 }} aria-hidden />}
        {submitLabel ?? MFA_MESSAGES.verify}
      </Button>
    </Box>
  );
}
