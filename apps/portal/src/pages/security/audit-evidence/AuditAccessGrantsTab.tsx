import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  AUDIT_GRANT_PURPOSES,
  approveAccessGrant,
  newAuditIntentId,
  requestAccessGrant,
  revokeAccessGrant,
  type AuditAccessGrant,
  type AuditGrantPurpose,
} from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import { AuditGrantCard } from './AuditGrantCard';
import { AuditErrorView } from './AuditStateViews';
import { useAuditRequest } from './useAuditRequest';

const G = AUDIT_EVIDENCE_COPY.grants;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface RequestForm {
  tenant_id: string;
  grantee_id: string;
  purpose: AuditGrantPurpose | '';
  purpose_reference: string;
  duration: string;
}

const EMPTY: RequestForm = { tenant_id: '', grantee_id: '', purpose: '', purpose_reference: '', duration: '30' };

/** Stable key per semantic payload so a retry reuses its idempotency key. */
function useIntentKeys() {
  const keys = useRef(new Map<string, string>());
  return {
    keyFor: (payload: string) => {
      const existing = keys.current.get(payload);
      if (existing) return existing;
      const created = newAuditIntentId();
      keys.current.set(payload, created);
      return created;
    },
    settle: (payload: string) => keys.current.delete(payload),
  };
}

/**
 * FR-010 exceptional support disclosure (operator only): request with a
 * closed-list purpose plus free text, second-person approval, revoke. The
 * requester's own grants (requested in this session) cannot be approved here;
 * the backend independently refuses self-approval (AUDIT.GRANT.INVALID).
 */
export function AuditAccessGrantsTab({ online }: { online: boolean }) {
  const [form, setForm] = useState<RequestForm>(EMPTY);
  const [grantId, setGrantId] = useState('');
  const [grantTenant, setGrantTenant] = useState('');
  const [ownGrantIds, setOwnGrantIds] = useState<ReadonlySet<string>>(new Set());
  const requested = useAuditRequest<AuditAccessGrant>();
  const acted = useAuditRequest<AuditAccessGrant>();
  const intents = useIntentKeys();

  const duration = Number(form.duration);
  const requestValid =
    UUID.test(form.tenant_id.trim()) &&
    UUID.test(form.grantee_id.trim()) &&
    form.purpose !== '' &&
    form.purpose_reference.trim().length > 0 &&
    form.purpose_reference.trim().length <= 200 &&
    Number.isInteger(duration) && duration >= 1 && duration <= 60;

  const submitRequest = async () => {
    if (!requestValid || form.purpose === '') return;
    const payload = JSON.stringify(form);
    const grant = await requested.run(() =>
      requestAccessGrant({
        intent_id: intents.keyFor(payload),
        tenant_id: form.tenant_id.trim(),
        grantee_id: form.grantee_id.trim(),
        purpose: form.purpose as AuditGrantPurpose,
        purpose_reference: form.purpose_reference.trim(),
        duration_minutes: duration,
      }),
    );
    if (grant) {
      intents.settle(payload);
      setOwnGrantIds((prior) => new Set([...prior, grant.id.toLowerCase()]));
      setForm(EMPTY);
    }
  };

  const id = grantId.trim().toLowerCase();
  const ownGrant = ownGrantIds.has(id);
  const actValid = UUID.test(id) && UUID.test(grantTenant.trim());

  const act = async (action: 'approve' | 'revoke') => {
    if (!actValid || (action === 'approve' && ownGrant)) return;
    const payload = `${action}:${id}:${grantTenant.trim()}`;
    const call = action === 'approve' ? approveAccessGrant : revokeAccessGrant;
    const grant = await acted.run(() => call(id, grantTenant.trim(), intents.keyFor(payload)));
    if (grant) intents.settle(payload);
  };

  const set = (key: keyof RequestForm) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value });

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography component="h3" variant="h6">
            {G.requestTitle}
          </Typography>
          <TextField required label={G.tenant} value={form.tenant_id} onChange={set('tenant_id')} />
          <TextField required label={G.grantee} value={form.grantee_id} onChange={set('grantee_id')} />
          <TextField select required label={G.purpose} value={form.purpose} onChange={set('purpose')}>
            {AUDIT_GRANT_PURPOSES.map((purpose) => (
              <MenuItem key={purpose} value={purpose}>
                {G.purposes[purpose]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            required
            label={G.purposeReference}
            value={form.purpose_reference}
            onChange={set('purpose_reference')}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <TextField
            required
            type="number"
            label={G.duration}
            value={form.duration}
            onChange={set('duration')}
            slotProps={{ htmlInput: { min: 1, max: 60 } }}
          />
          <Box>
            <Button
              variant="contained"
              disabled={!online || !requestValid || requested.pending}
              onClick={() => void submitRequest()}
            >
              {G.request}
            </Button>
          </Box>
          {requested.error ? <AuditErrorView error={requested.error} /> : null}
          {requested.data ? <AuditGrantCard grant={requested.data} /> : null}
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography component="h3" variant="h6">
            {G.actTitle}
          </Typography>
          <Typography>{G.actIntro}</Typography>
          <TextField label={G.grantId} value={grantId} onChange={(e) => setGrantId(e.target.value)} />
          <TextField label={G.tenant} value={grantTenant} onChange={(e) => setGrantTenant(e.target.value)} />
          {ownGrant ? (
            <Alert severity="info" role="status">
              {G.ownGrant}
            </Alert>
          ) : null}
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {G.revokeNote}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              disabled={!online || !actValid || ownGrant || acted.pending}
              onClick={() => void act('approve')}
            >
              {G.approve}
            </Button>
            <Button
              variant="outlined"
              color="error"
              disabled={!online || !actValid || acted.pending}
              onClick={() => void act('revoke')}
            >
              {G.revoke}
            </Button>
          </Box>
          {acted.error ? (
            <AuditErrorView error={acted.error} overrides={{ 'grant-invalid': G.grantInvalid }} />
          ) : null}
          {acted.data ? <AuditGrantCard grant={acted.data} /> : null}
        </Stack>
      </Paper>
    </Stack>
  );
}
