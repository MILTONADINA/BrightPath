import { useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { SignupStageForm } from '@/components/auth/signup/SignupStageForm';
import type { SelfSignupPort } from '@/lib/api/self-signup/contract';
import { useSignupResource } from '@/lib/api/self-signup/use-signup-resource';
import { newIntentId } from '@/lib/api/auth/web-session-helpers';
import { SIGNUP_APPROVER_PROMPT, SignupApproverRequiredError } from '@/lib/api/self-signup/refusal';

export interface SelfSignupPageProps { client: SelfSignupPort; onOpenSchool: () => void }
/** Dormant practice entry. No route or release screen is enabled by this component. */
export function SelfSignupPage(props: SelfSignupPageProps) {
  // Replacing the injected authority remounts all in-flight presentation state.
  const [owner, setOwner] = useState(props.client);
  const [revision, setRevision] = useState(0);
  if (owner !== props.client) { setOwner(props.client); setRevision(revision + 1); }
  return <SignupJourney key={revision} {...props} />;
}
function SignupJourney({ client, onOpenSchool }: SelfSignupPageProps) {
  const resource = useSignupResource(client.resume);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [approverRequired, setApproverRequired] = useState(false);
  const lock = useRef(false);
  const intents = useRef(new Map<string, string>());
  async function run(stage: string, action: (intent: string) => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(false); setApproverRequired(false);
    let intent = intents.current.get(stage);
    if (!intent) { intent = newIntentId(); intents.current.set(stage, intent); }
    try { await action(intent); await resource.refresh(); }
    catch (failure) {
      if (failure instanceof SignupApproverRequiredError) setApproverRequired(true);
      else setError(true);
    }
    finally { lock.current = false; setBusy(false); }
  }
  const progress = resource.value;
  return <Stack component="main" spacing={2} sx={{ maxWidth: 560, mx: 'auto', p: 3 }}>
    {(busy || resource.busy) && <CircularProgress aria-label="Checking signup progress" />}
    {(error || resource.error) && <Alert severity="warning">
      Signup could not be confirmed. It may be unfinished; resume to check safely. No school access has been inferred.
    </Alert>}
    {approverRequired && <Alert severity="warning">
      {SIGNUP_APPROVER_PROMPT}
    </Alert>}
    {progress && ['register', 'confirm_email', 'school_details'].includes(progress.stage) &&
      <SignupStageForm key={progress.stage} progress={progress} busy={busy || resource.busy}
        onRegister={(input) => void run('register', (intent) => client.register(input, intent))}
        onConfirm={(code) => void run('confirm', (intent) => client.confirm({ code }, intent))}
        onSchool={(input) => void run('school', (intent) => client.createSchool(input, intent))} />}
    {progress?.stage === 'opening' && <>
      <Typography component="h1" variant="h5">Your school is being opened</Typography>
      <Typography>We are checking the server result. Do not register or pay again.</Typography>
    </>}
    {progress?.stage === 'open' && <>
      <Typography component="h1" variant="h5">Your school is open</Typography>
      <Typography>Continue through the secure school session and any required identity checks.</Typography>
      <Button onClick={onOpenSchool} variant="contained">Enter school</Button>
    </>}
    <Button disabled={busy || resource.busy} onClick={() => { setError(false); void resource.refresh(); }}>Resume signup</Button>
    <Typography variant="body2">Progress is held by the server, not in this shared device's browser storage. Phone and social signup are not available.</Typography>
  </Stack>;
}
