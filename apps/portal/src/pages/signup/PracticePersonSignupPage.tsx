import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { createPracticePersonClient, type OpenedSchool, type PracticeSchoolInput } from '@/lib/api/self-signup/practice-person-client';
import { SCHOOL_OPEN_REFUSALS, SchoolOpenRefusedError } from '@/lib/api/self-signup/school-open-refusal';
import { PracticeSchoolForm } from './PracticeSchoolForm';
import { PracticeSignupPrice } from './PracticeSignupPrice';
import type { SignupProgress } from '@/lib/api/self-signup/contract';

/** No release screen admission. This entry shows the exact implemented boundary. */
export default function PracticePersonSignupPage() {
  const client = useMemo(() => createPracticePersonClient(), []);
  const [progress, setProgress] = useState<SignupProgress | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [opened, setOpened] = useState<OpenedSchool | null>(null);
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
  async function openSchool(input: PracticeSchoolInput, intent: string) {
    if (locked.current) return;
    const generation = lifecycle.current;
    locked.current = true; setBusy(true); setError(false); setRefusal(null);
    try { const value = await client.openSchool(input, intent); if (lifecycle.current === generation) setOpened(value); }
    catch (failure) {
      if (lifecycle.current !== generation) return;
      if (failure instanceof SchoolOpenRefusedError) setRefusal(SCHOOL_OPEN_REFUSALS[failure.code]);
      else setError(true);
    }
    finally { locked.current = false; if (lifecycle.current === generation) setBusy(false); }
  }
  return <Stack component="main" spacing={2} sx={{ maxWidth: 560, mx: 'auto', p: 3 }}>
    <Typography component="h1" variant="h5">Practice signup</Typography>
    {busy && <CircularProgress aria-label="Checking signup progress" />}
    {error && <Alert severity="warning">Signup is unavailable or unfinished. Resume to check the server result. No school access has been inferred.</Alert>}
    {refusal && <Alert severity="warning">{refusal}</Alert>}
    {opened ? <Stack spacing={2}>
      <Alert severity="success">
        Your school is open. The free trial ends on {opened.trialEndsAt.slice(0, 10)}.
      </Alert>
      {/* INV-AUTHZ-562: a school administrator needs a second factor; lead there. */}
      <Typography>
        Your account manages this school, so it needs two-step sign-in before you can use it. Sign in, then
        set up an authenticator app when asked.
      </Typography>
      <Button href="/auth" variant="contained" sx={{ minHeight: 48 }}>Sign in and set up two-step sign-in</Button>
      <Typography>After that, your trial and price are under School Plan in the menu.</Typography>
    </Stack> :progress?.stage === 'school_details' ? <PracticeSchoolForm busy={busy} onSubmit={(input, intent) => void openSchool(input, intent)}
      price={(country) => progress.price && <PracticeSignupPrice price={progress.price} country={country} busy={busy} onRetry={() => void run(client.resume)} />} /> : progress && <Box component="form" onSubmit={(event) => {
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
    {!opened && <Button disabled={busy} onClick={() => void run(client.resume)}>Resume signup</Button>}
    <Typography variant="body2">Progress stays on the server. Email delivery is captured locally; no external message is sent.</Typography>
  </Stack>;
}
