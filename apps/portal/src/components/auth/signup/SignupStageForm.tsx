import { useEffect, useRef } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import type { SchoolInput, SignupProgress } from '@/lib/api/self-signup/contract';

interface Props {
  progress: SignupProgress;
  busy: boolean;
  onRegister: (input: { email: string; password: string }) => void;
  onConfirm: (code: string) => void;
  onSchool: (input: SchoolInput) => void;
}
export function SignupStageForm({ progress, busy, onRegister, onConfirm, onSchool }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [progress.stage]);
  const stage = progress.stage;
  const title = stage === 'register' ? 'Create your account' : stage === 'confirm_email' ?
    'Confirm your email' : 'Add your school';
  return (
    <Box component="form" aria-labelledby="signup-heading" onSubmit={(event) => {
      event.preventDefault();
      if (busy) return;
      const data = new FormData(event.currentTarget);
      const field = (name: string) => String(data.get(name) ?? '');
      if (stage === 'register') onRegister({ email: field('email'), password: field('password') });
      if (stage === 'confirm_email') onConfirm(field('code'));
      if (stage === 'school_details') onSchool({
        name: field('name'), country: field('country'), institutionType: field('institutionType'),
        expectedStudents: Number(field('expectedStudents')),
      });
    }}>
      <Stack spacing={2}>
        <Typography component="h1" variant="h5" id="signup-heading" tabIndex={-1} ref={heading}>{title}</Typography>
        {stage === 'register' && <>
          <TextField name="email" label="Email" type="email" autoComplete="email" required disabled={busy} />
          <TextField name="password" label="Password" type="password" autoComplete="new-password" required disabled={busy}
            helperText="The server enforces the current password policy." />
        </>}
        {stage === 'confirm_email' && <>
          <Typography>Enter the confirmation code from your email. If sending is unavailable, you can resume later.</Typography>
          <TextField name="code" label="Email confirmation code" autoComplete="one-time-code" required disabled={busy} />
        </>}
        {stage === 'school_details' && <>
          <TextField name="name" label="School name" defaultValue={progress.school?.name ?? ''} required disabled={busy} />
          <TextField name="country" label="Country code" defaultValue={progress.school?.country ?? ''} required disabled={busy}
            helperText="Two-letter country code, for example KE. Pricing follows the school's country."
            slotProps={{ htmlInput: { pattern: '[A-Z]{2}', maxLength: 2 } }} />
          <TextField name="institutionType" label="Institution type" defaultValue={progress.school?.institutionType ?? ''}
            required disabled={busy} helperText="The server validates availability for your institution." />
          <TextField name="expectedStudents" label="Expected student count" type="number" required disabled={busy}
            defaultValue={progress.school?.expectedStudents ?? ''} slotProps={{ htmlInput: { min: 0, step: 1 } }}
            helperText="This is an estimate, not the active-enrolment count used for billing." />
          <Typography>No payment details are requested here. The server confirms trial eligibility and opens the school.</Typography>
        </>}
        <Button variant="contained" type="submit" disabled={busy}>
          {stage === 'register' ? 'Register' : stage === 'confirm_email' ? 'Confirm email' : 'Open school'}
        </Button>
      </Stack>
    </Box>
  );
}
