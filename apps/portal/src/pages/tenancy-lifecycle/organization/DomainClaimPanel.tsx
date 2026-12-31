/**
 * Custom-domain claim (feature 36 FR-021, BP-TENANT-DOMAIN-VERIFY-001):
 * request a claim, place the provider challenge in DNS, then verify, rotate
 * or remove it. The browser never sends a DNS answer as proof: verify names
 * only the outstanding challenge and the provider observes it. Verification
 * grants no tenant access; removal (also the domain-loss path) is audited.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ExactLiteralConfirm from '../ExactLiteralConfirm';
import { useStepUpLapse } from './step-up-lapse';
import { useStoredClaims } from './useStoredClaims';
import { DENIED_COPY, OFFLINE_COPY, isDenied, isOnline, literalMatches, saveFailureMessage } from '../lifecycle-screen-shared';
import { organizationRefusalMessage, postLifecycleMutation, useActionIntents } from './organization-screen-shared';

export interface DomainClaim {
  id: string;
  tenant_id: string;
  domain: string;
  state: 'pending' | 'verified' | 'removed';
  challenge_ref: string | null;
  challenge_expires_at: string | null;
  verified_at: string | null;
  removed_at: string | null;
  version: number;
}

/** Lower-case ASCII host, as the server validates; IDN needs a reviewed policy. */
const HOST_PATTERN = /^(?!.*xn--)(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const STATE_LABEL: Record<DomainClaim['state'], string> = {
  pending: 'Waiting for verification',
  verified: 'Verified',
  removed: 'Removed',
};

export default function DomainClaimPanel({ tenantId }: { tenantId: string }) {
  const [domain, setDomain] = useState('');
  const [reason, setReason] = useState('');
  const [removeText, setRemoveText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const { intentFor, settle } = useActionIntents();
  const lapsed = useStepUpLapse();
  const base = `/platform/tenants/${tenantId}/domain-claims`;

  const { claim, setClaim, status, choices } = useStoredClaims<DomainClaim>(tenantId, base);
  const run = async (action: string, path: string, body: Record<string, unknown> = {}) => {
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setBusy(action);
    setError(null);
    try {
      const next = await postLifecycleMutation<DomainClaim>(path, intentFor(action), body);
      settle(action);
      setClaim(next);
      setReason('');
      setRemoveText('');
    } catch (err) {
      if (lapsed(err)) return;
      if (isDenied(err)) setDenied(true);
      else setError(saveFailureMessage(err, organizationRefusalMessage));
    } finally {
      setBusy(null);
    }
  };

  const hostOk = HOST_PATTERN.test(domain);
  const request = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (hostOk) void run(`request:${domain}`, base, { domain });
  };

  if (denied) return <Alert severity="info">{DENIED_COPY}</Alert>;
  if (status) return status;

  const active = claim && claim.state !== 'removed';
  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;
  return (
    <Stack spacing={2}>
      {choices((item) => item.domain, busy !== null, () => {
        setError(null);
        setRemoveText(''); setReason('');
      })}
      {error && (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      )}
      {!active && (
        <Box component="form" onSubmit={request} noValidate sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
          <TextField
            id="domain-claim-domain"
            label="Domain"
            placeholder="school.example.org"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            error={domain.length > 0 && !hostOk}
            helperText="Lower-case domain name you control."
            inputProps={{ maxLength: 253, spellCheck: false, autoCapitalize: 'none' }}
            sx={{ flex: 1 }}
          />
          <Button type="submit" variant="contained" disabled={!hostOk || busy !== null} sx={{ mt: 1 }}>
            {busy?.startsWith('request:') ? <CircularProgress size={16} /> : 'Request'}
          </Button>
        </Box>
      )}
      {claim && (
        <Stack spacing={1} aria-live="polite">
          <Typography variant="body1">
            <Box component="span" sx={{ fontFamily: 'monospace' }}>
              {claim.domain}
            </Box>{' '}
            <Chip size="small" label={STATE_LABEL[claim.state]} variant="outlined" />
          </Typography>
          {claim.state === 'pending' && claim.challenge_ref === null && (
            <Alert severity="warning">No challenge was issued yet. Rotate to request one.</Alert>
          )}
          {claim.state === 'pending' && claim.challenge_ref !== null && (
            <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <Typography variant="body2" id="domain-claim-challenge-label">
                In your DNS, add a TXT record named _brightpath-verify.{claim.domain} with exactly this value, then select Verify:
              </Typography>
              <Typography
                variant="body1"
                component="p"
                aria-labelledby="domain-claim-challenge-label"
                sx={{ fontFamily: 'monospace', wordBreak: 'break-all', my: 1 }}
              >
                {claim.challenge_ref}
              </Typography>
              {claim.challenge_expires_at && (
                <Typography variant="body2">
                  This challenge expires {new Date(claim.challenge_expires_at).toLocaleString()}.
                </Typography>
              )}
            </Box>
          )}
          {claim.state === 'pending' && (
            <Stack direction="row" spacing={1}>
              <Button
                variant="contained"
                disabled={busy !== null || claim.challenge_ref === null}
                onClick={() =>
                  void run(`verify:${claim.id}:${claim.challenge_ref}`, `${base}/${claim.id}/verify`, {
                    challenge_ref: claim.challenge_ref,
                  })
                }
              >
                Verify
              </Button>
              <Button
                disabled={busy !== null}
                onClick={() => void run(`rotate:${claim.id}:${claim.version}`, `${base}/${claim.id}/rotate`)}
              >
                Rotate challenge
              </Button>
            </Stack>
          )}
          {active && (
            <>
              <TextField
                id="domain-claim-remove-reason"
                label="Reason for removal"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={busy !== null}
                inputProps={{ maxLength: 500 }}
                helperText="At least 3 characters. Removal is recorded."
                fullWidth
              />
              <ExactLiteralConfirm
                id="domain-claim-remove-confirm"
                literal={claim.domain}
                instruction="To remove this domain claim, type the domain exactly."
                value={removeText}
                onChange={setRemoveText}
                disabled={busy !== null}
              />
              <Button
                color="warning"
                disabled={busy !== null || !reasonOk || !literalMatches(removeText, claim.domain)}
                onClick={() => void run(`remove:${claim.id}:${reason.trim()}`,`${base}/${claim.id}/remove`, { reason: reason.trim() })}
                sx={{ alignSelf: 'flex-start' }}
              >
                Remove domain
              </Button>
            </>
          )}
        </Stack>
      )}
    </Stack>
  );
}
