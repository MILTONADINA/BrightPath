/**
 * List A BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001, platform operator scope:
 * grant the platform operator role to another existing, active profile, or
 * revoke such a grant (POST /access/role-grants/platform and
 * /access/role-grants/platform/:id/revocations, role-grants.controller.ts).
 * Both need a fresh PLATFORM_ROLE_GRANT step-up (password + TOTP) and an MFA
 * proof; the backend decides authority. The portal gate is presentation only.
 *
 * The recipient is chosen from the server's eligible people; the profile id
 * stays typeable when that read is unavailable. One intent is frozen per request, so a retry can never apply twice.
 */
import { useRef, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useMutation } from '@tanstack/react-query';
import { Alert, Box, Button, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useStepUp } from '@/components/web-session/useStepUp';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { grantError, isDefiniteGrantRefusal } from '@/pages/admin/role-grants/grants-api';
import EligibleRecipientField from './EligibleRecipientField';
import { platformGrantAdmission, sendPlatformGrantRequest, type PlatformGrantRequest } from './platform-grants-api';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PlatformGrantsPage({ embedded = false }: { embedded?: boolean }) {
  const projection = useCapabilityProjection();
  const access = platformGrantAdmission(projection);
  const { runWithStepUp } = useStepUp();
  const [principal, setPrincipal] = useState('');
  const [issueReason, setIssueReason] = useState('');
  const [grantId, setGrantId] = useState('');
  const [revokeReason, setRevokeReason] = useState('');
  const [last, setLast] = useState<PlatformGrantRequest | null>(null);
  const [notice, setNotice] = useState('');
  const submitted = useRef({ principal, issueReason, grantId, revokeReason });
  const markIssued = useUnsavedDraft({ principal, issueReason }, !!last);
  const markRevoked = useUnsavedDraft({ grantId, revokeReason }, !!last);
  const mutation = useMutation({
    mutationFn: (request: PlatformGrantRequest) =>
      runWithStepUp('PLATFORM_ROLE_GRANT', () => sendPlatformGrantRequest(request)),
    retry: false,
    onSuccess: (grant, request) => {
      setLast(null);
      if (request.kind === 'issue') {
        markIssued({ principal: submitted.current.principal, issueReason: submitted.current.issueReason });
        if (!grantId && !revokeReason) {
          markRevoked({ grantId: grant.id, revokeReason: '' });
          setGrantId(grant.id);
        }
        setNotice(`Platform access granted. Grant ${grant.id} is ${grant.state}.`);
      } else {
        markRevoked({ grantId: submitted.current.grantId, revokeReason: submitted.current.revokeReason });
        setNotice(`Platform access removed. Grant ${grant.id} is ${grant.state}.`);
      }
    },
  });
  if (projection.status === 'loading') return <Skeleton aria-label="Loading access" />;
  if (!access.issue && !access.revoke) {
    return <Alert severity="warning">Platform access management is not available for this account.</Alert>;
  }
  const pending = !!last;
  const submit = (request: PlatformGrantRequest) => {
    submitted.current = { principal, issueReason, grantId, revokeReason };
    setNotice(''); setLast(request); mutation.mutate(request);
  };
  const cancelled = mutation.error instanceof Error && mutation.error.message === 'VERIFICATION_CANCELLED';
  return <Box component={embedded ? 'section' : 'main'} sx={embedded ? undefined : { p: { xs: 2, md: 3 }, maxWidth: 900, mx: 'auto' }}>
    <Stack spacing={2}>
      <Typography variant={embedded ? 'h6' : 'h4'} component={embedded ? 'h2' : 'h1'}>Platform access</Typography>
      <Typography>Grant or remove the platform operator role of another person. You cannot grant yourself. Password and TOTP verification is required for each change.</Typography>
      <Box aria-live="polite">
        {notice && <Alert severity="success">{notice}</Alert>}
        {mutation.isError && <Alert severity="error">{cancelled ? 'Verification was not completed. No access change was sent.' : grantError(mutation.error)}</Alert>}
        {mutation.isPending && <Typography role="status">Verifying and sending access change…</Typography>}
      </Box>
      {pending && !mutation.isPending && <Stack direction="row" spacing={1}>
        <Button onClick={() => last && mutation.mutate(last)}>Retry same request</Button>
        {isDefiniteGrantRefusal(mutation.error) && <Button onClick={() => { mutation.reset(); setLast(null); }}>Start a corrected request</Button>}
      </Stack>}
      {access.issue && <Box component="form" aria-label="Grant platform access" onSubmit={(event) => {
        event.preventDefault();
        submit({ kind: 'issue', body: { intent_id: newIntentId(), principal_id: principal.trim(), ...(issueReason ? { reason: issueReason } : {}) } });
      }}><Stack spacing={2}>
        <Typography variant="h5" component="h2">Grant platform access</Typography>
        <EligibleRecipientField value={principal} disabled={pending} onChoose={setPrincipal} />
        <TextField label="Recipient profile ID" value={principal} disabled={pending} required
          error={principal !== '' && !UUID.test(principal.trim())} onChange={(e) => setPrincipal(e.target.value)} />
        <TextField label="Grant reason (optional)" value={issueReason} disabled={pending}
          slotProps={{ htmlInput: { maxLength: 500 } }} onChange={(e) => setIssueReason(e.target.value)} />
        <Box><Button type="submit" variant="contained" disabled={pending || !UUID.test(principal.trim())}>Grant platform access</Button></Box>
      </Stack></Box>}
      {access.revoke && <Box component="form" aria-label="Remove platform access" onSubmit={(event) => {
        event.preventDefault();
        submit({ kind: 'revoke', id: grantId.trim(), body: { intent_id: newIntentId(), ...(revokeReason ? { reason: revokeReason } : {}) } });
      }}><Stack spacing={2}>
        <Typography variant="h5" component="h2">Remove platform access</Typography>
        <TextField label="Platform grant ID" value={grantId} disabled={pending} required
          error={grantId !== '' && !UUID.test(grantId.trim())} onChange={(e) => setGrantId(e.target.value)} />
        <TextField label="Removal reason (optional)" value={revokeReason} disabled={pending}
          slotProps={{ htmlInput: { maxLength: 500 } }} onChange={(e) => setRevokeReason(e.target.value)} />
        <Box><Button type="submit" color="error" variant="outlined" disabled={pending || !UUID.test(grantId.trim())}>Remove platform access</Button></Box>
      </Stack></Box>}
    </Stack>
  </Box>;
}
