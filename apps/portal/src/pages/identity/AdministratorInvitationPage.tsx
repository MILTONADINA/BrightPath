/** INV-AUTHZ-044: the platform operator invites the first school administrator.
 * Target references come from provisioning, never the operator's school context.
 * Client guards are presentation only; the server checks live operator authority.
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { InvitationLinkPanel } from '@/components/identity/InvitationLinkPanel';
import { issueAdministratorInvitation, type AdministratorInvitationBody } from '@/lib/api/identity/administrator-invitation-api';
import type { IdentityInvitationIssued } from '@/lib/api/identity/identity-api-types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Request = { tenantId: string; body: AdministratorInvitationBody };

function uncertain(error: unknown): boolean {
  const response = (error as { response?: { status?: number } } | null)?.response;
  return !response || response.status === 408 || response.status === 429 ||
    (typeof response.status === 'number' && response.status >= 500);
}

export default function AdministratorInvitationPage() {
  const online = useOnlineStatus();
  const [tenantId, setTenantId] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<'unknown' | 'refused' | null>(null);
  const [issued, setIssued] = useState<IdentityInvitationIssued | null>(null);
  const [pending, setPending] = useState<Request | null>(null);
  const inFlight = useRef(false);
  const valid = UUID.test(tenantId.trim()) && UUID.test(schoolId.trim()) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim().length <= 254;

  const send = async (request: Request) => {
    if (!navigator.onLine || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    setIssued(null);
    setPending(request);
    try {
      const receipt = await issueAdministratorInvitation(request.tenantId, request.body);
      // Only component state holds the one-time link: no query cache or storage.
      setIssued(receipt);
      setPending(null);
    } catch (error) {
      if (uncertain(error)) setFailure('unknown');
      else {
        setFailure('refused');
        setPending(null);
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid || !online || busy || pending) return;
    void send({ tenantId: tenantId.trim(), body: {
      intent_id: crypto.randomUUID(), leaf_school_id: schoolId.trim(), contact_email: email.trim(),
    } });
  };
  const locked = busy || pending !== null;

  return (
    <Paper sx={{ maxWidth: 720, mx: 'auto', p: { xs: 2, sm: 3 } }}>
      <Typography component="h1" variant="h5" gutterBottom>Invite school administrator</Typography>
      <Typography sx={{ mb: 2 }}>
        Platform operator only. Use the tenant and leaf school references from provisioning.
        The server checks that the school belongs to that tenant and fixes access to school administrator.
      </Typography>
      {!online && <Alert severity="warning">Online required. Nothing is queued.</Alert>}
      <Box component="form" onSubmit={submit}>
        <Stack spacing={2}>
          <TextField label="Tenant ID" required value={tenantId} disabled={locked}
            onChange={(event) => setTenantId(event.target.value)} />
          <TextField label="Leaf school ID" required value={schoolId} disabled={locked}
            onChange={(event) => setSchoolId(event.target.value)} />
          <TextField label="Administrator email" type="email" required autoComplete="off"
            value={email} disabled={locked} onChange={(event) => setEmail(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 254 } }} />
          <Button type="submit" variant="contained" disabled={!valid || !online || locked} sx={{ minHeight: 48 }}>
            Invite administrator
          </Button>
          {busy && <Typography role="status">Waiting for the server receipt…</Typography>}
          {failure && <Alert severity={failure === 'unknown' ? 'warning' : 'error'}>
            {failure === 'unknown'
              ? 'We could not confirm whether the invitation was recorded. Retry the same invitation when online; do not create another.'
              : 'Invitation not recorded. This action is not available for these details or your current authority.'}
          </Alert>}
          {failure === 'unknown' && pending && <Button disabled={!online || busy} sx={{ minHeight: 48 }}
            onClick={() => { void send(pending); }}>Retry same invitation</Button>}
          {issued && <Stack spacing={1}>
            <Alert severity="success" role="status">Invitation recorded.</Alert>
            <Typography>Invitation reference: {issued.id}</Typography>
            <Typography>Expires at (server time): {issued.expires_at}</Typography>
            <InvitationLinkPanel link={issued.setup_link} linkShown={issued.link_shown === true}
              onDismiss={() => setIssued((current) => current ? { ...current, setup_link: undefined, link_shown: false } : null)} />
          </Stack>}
        </Stack>
      </Box>
    </Paper>
  );
}
