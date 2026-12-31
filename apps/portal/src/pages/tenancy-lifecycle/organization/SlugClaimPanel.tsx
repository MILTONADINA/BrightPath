/**
 * Tenant slug claim (feature 36 FR-024, BP-TENANT-SLUG-CLAIM-001): reserve,
 * confirm or release an organization address in the verified unique
 * namespace. Each transition is its own request with its own intent; a retry
 * after a lost response reuses that intent, so it reconciles the same claim.
 * A slug grants no session, tenant or school authority.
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

export interface SlugClaim {
  id: string;
  tenant_id: string;
  slug: string;
  state: 'reserved' | 'confirmed' | 'released' | 'expired';
  expires_at: string | null;
  confirmed_at: string | null;
  released_at: string | null;
  version: number;
}

/** Same shape the server validates (TENANT_SLUG_PATTERN); sent exactly as typed. */
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,61})[a-z0-9]$/;

const STATE_LABEL: Record<SlugClaim['state'], string> = {
  reserved: 'Reserved, not yet confirmed',
  confirmed: 'Confirmed',
  released: 'Released',
  expired: 'Expired',
};

export default function SlugClaimPanel({ tenantId }: { tenantId: string }) {
  const [slug, setSlug] = useState('');
  const [releaseText, setReleaseText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const { intentFor, settle } = useActionIntents();
  const lapsed = useStepUpLapse();
  const base = `/platform/tenants/${tenantId}/slug-claims`;

  const { claim, setClaim, status, choices } = useStoredClaims<SlugClaim>(tenantId, base);
  const run = async (action: string, path: string, body: Record<string, unknown> = {}) => {
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    setBusy(action);
    setError(null);
    try {
      const next = await postLifecycleMutation<SlugClaim>(path, intentFor(action), body);
      settle(action);
      setClaim(next);
      setReleaseText('');
    } catch (err) {
      if (lapsed(err)) return;
      if (isDenied(err)) setDenied(true);
      else setError(saveFailureMessage(err, organizationRefusalMessage));
    } finally {
      setBusy(null);
    }
  };

  const slugOk = SLUG_PATTERN.test(slug);
  const reserve = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (slugOk) void run(`reserve:${slug}`, base, { slug });
  };

  if (denied) return <Alert severity="info">{DENIED_COPY}</Alert>;
  if (status) return status;

  const open = claim && (claim.state === 'reserved' || claim.state === 'confirmed');
  return (
    <Stack spacing={2}>
      {choices((item) => item.slug, busy !== null, () => {
        setError(null);
        setReleaseText('');
      })}
      {error && (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      )}
      {!open && (
        <Box component="form" onSubmit={reserve} noValidate sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
          <TextField
            id="slug-claim-slug"
            label="Organization address"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            error={slug.length > 0 && !slugOk}
            helperText="3 to 63 lower-case letters, digits or inner hyphens. Sent exactly as typed."
            inputProps={{ maxLength: 63, spellCheck: false, autoCapitalize: 'none' }}
            sx={{ flex: 1 }}
          />
          <Button type="submit" variant="contained" disabled={!slugOk || busy !== null} sx={{ mt: 1 }}>
            {busy?.startsWith('reserve:') ? <CircularProgress size={16} /> : 'Reserve'}
          </Button>
        </Box>
      )}
      {claim && (
        <Stack spacing={1} aria-live="polite">
          <Typography variant="body1">
            <Box component="span" sx={{ fontFamily: 'monospace' }}>
              {claim.slug}
            </Box>{' '}
            <Chip size="small" label={STATE_LABEL[claim.state]} variant="outlined" />
          </Typography>
          {claim.state === 'reserved' && claim.expires_at && (
            <Typography variant="body2">
              Confirm before {new Date(claim.expires_at).toLocaleString()}, or the reservation expires.
            </Typography>
          )}
          {claim.state === 'reserved' && (
            <Button
              variant="contained"
              disabled={busy !== null}
              onClick={() => void run(`confirm:${claim.id}`, `${base}/${claim.id}/confirm`)}
              sx={{ alignSelf: 'flex-start' }}
            >
              Confirm address
            </Button>
          )}
          {open && (
            <>
              <ExactLiteralConfirm
                id="slug-claim-release-confirm"
                literal={claim.slug}
                instruction="To release this address, type it exactly. Another organization may then claim it."
                value={releaseText}
                onChange={setReleaseText}
                disabled={busy !== null}
              />
              <Button
                color="warning"
                disabled={busy !== null || !literalMatches(releaseText, claim.slug)}
                onClick={() => void run(`release:${claim.id}`, `${base}/${claim.id}/release`)}
                sx={{ alignSelf: 'flex-start' }}
              >
                Release address
              </Button>
            </>
          )}
        </Stack>
      )}
    </Stack>
  );
}
