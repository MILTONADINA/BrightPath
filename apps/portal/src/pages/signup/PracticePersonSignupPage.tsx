import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { createPracticePersonClient } from '@/lib/api/self-signup/practice-person-client';
import type { SignupProgress } from '@/lib/api/self-signup/contract';

/** No release screen admission. This entry shows the exact implemented boundary. */
export default function PracticePersonSignupPage() {
  const client = useMemo(() => createPracticePersonClient(), []);
  const [progress, setProgress] = useState<SignupProgress | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const lifecycle = useRef(0);
  const locked = useRef(false);
  useEffect(() => {
    const generation = ++lifecycle.current;
    client.resume().then((value) => { if (lifecycle.current === generation) setProgress(value); })
      .catch(() => { if (lifecycle.current === generation) setError(true); })
      .finally(() => { if (lifecycle.current === generation) setBusy(false); });
    return () => { lifecycle.current += 1; client.dispose(); };
  }, [client]);
  async function run(action: () => Promise<SignupProgress>) {
    if (locked.current) return;
    const generation = lifecycle.current;
    locked.current = true; setBusy(true); setError(false);
    try { const value = await action(); if (lifecycle.current === generation) setProgress(value); }
    catch { if (lifecycle.current === generation) setError(true); }
    finally { locked.current = false; if (lifecycle.current === generation) setBusy(false); }
  }
  return <Stack component="main" spacing={2} sx={{ maxWidth: 560, mx: 'auto', p: 3 }}>
    <Typography component="h1" variant="h5">Practice signup</Typography>
    {busy && <CircularProgress aria-label="Checking signup progress" />}
    {error && <Alert severity="warning">Signup is unavailable or unfinished. Resume to check the server result. No school access has been inferred.</Alert>}
    {progress?.stage === 'school_details' ? <Alert severity="info">
      Your email is confirmed. School opening is not available here until the server has an authorized trial policy binding. No payment details are required.
    </Alert> : progress && <Box component="form" onSubmit={(event) => {
      event.preventDefault(); if (busy) return;
      const fields = new FormData(event.currentTarget);
      if (progress.stage === 'register') void run(() => client.register({ email: String(fields.get('email') ?? ''), password: String(fields.get('password') ?? '') }));
      else void run(() => client.confirm(String(fields.get('code') ?? '')));
    }}>
      <Stack spacing={2}>
        {progress.stage === 'register' ? <>
          <TextField name="email" label="Email" type="email" autoComplete="email" disabled={busy} required />
          <TextField name="password" label="Password" type="password" autoComplete="new-password" disabled={busy} required />
        </> : <TextField name="code" label="Email confirmation code" autoComplete="one-time-code" disabled={busy} required />}
        <Button type="submit" variant="contained" disabled={busy}>{progress.stage === 'register' ? 'Register' : 'Confirm email'}</Button>
      </Stack>
    </Box>}
    <Button disabled={busy} onClick={() => void run(client.resume)}>Resume signup</Button>
    <Typography variant="body2">Progress stays on the server. Email delivery is captured locally; no external message is sent.</Typography>
  </Stack>;
}
