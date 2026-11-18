/**
 * Feature 36 FR-009 / FR-011 / FR-012 / US-36.2 — tenant-side read-only view
 * of approved commercial offers.
 *
 * - Shows only what GET /entitlements/offers returns for this tenant.
 * - Absence reads as "unavailable" with a contact-support next step; no free,
 *   default or trial plan is ever invented client-side.
 * - There is no subscribe, select, activate or start-trial control: a UI
 *   selection must never be mistaken for terms or an entitlement.
 * - A trial is shown only when the approved offer itself carries trial terms.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  fetchTenantOffers,
  type TenantOfferEntry,
  type TenantOffersResult,
} from '@/lib/api/tenant/offers';

export const NO_APPROVED_OFFER_TEXT = 'No approved offer is available for this tenant.';
export const SUPPORT_PATH = '/help';

type PanelState =
  | { phase: 'loading' }
  | { phase: 'ready'; result: TenantOffersResult }
  | { phase: 'offline' }
  | { phase: 'denied' }
  | { phase: 'error' };

const PERIOD_LABEL: Record<string, string> = {
  agreement: 'per agreement',
  month: 'per month',
  year: 'per year',
};

function errorStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function SupportLink() {
  return (
    <Link component={RouterLink} to={SUPPORT_PATH} underline="always">
      Contact support
    </Link>
  );
}

function OfferCard({ entry }: { entry: TenantOfferEntry }) {
  const { offer } = entry;
  const period = PERIOD_LABEL[offer.billing_period] ?? offer.billing_period;
  const headingId = `tenant-offer-${offer.id}`;
  return (
    <Card variant="outlined" component="article" aria-labelledby={headingId}>
      <CardContent>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1 }}>
          <Typography id={headingId} variant="h6" component="h3">
            {offer.plan_code}
          </Typography>
          <Chip size="small" label={`Version ${offer.version}`} variant="outlined" />
          <Chip size="small" label="Approved offer" color="success" variant="outlined" />
        </Stack>
        {/* Exact decimal string from the backend; never converted to a float. */}
        <Typography variant="body1" sx={{ fontWeight: 600 }}>
          {offer.currency} {offer.price_amount} {period}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Tax {offer.tax_code} at rate {offer.tax_rate}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Valid {formatDate(offer.valid_from)} to {formatDate(offer.valid_to)}
        </Typography>
        {offer.trial_days !== null && (
          <Typography variant="body2" sx={{ mt: 1 }}>
            Approved trial terms: {offer.trial_days} days
            {offer.trial_conversion === 'none' ? ', no automatic conversion' : ''}.
          </Typography>
        )}
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
          Terms reference {offer.terms_ref}. Nothing on this page activates a subscription; to
          accept these terms, contact support.
        </Typography>
      </CardContent>
    </Card>
  );
}

export interface TenantOffersPanelProps {
  /** Heading level context; defaults to a section heading. */
  title?: string;
}

export function TenantOffersPanel({ title = 'Commercial offers' }: TenantOffersPanelProps) {
  const [state, setState] = useState<PanelState>({ phase: 'loading' });

  const load = useCallback(async () => {
    if (isOffline()) {
      setState({ phase: 'offline' });
      return;
    }
    setState({ phase: 'loading' });
    try {
      setState({ phase: 'ready', result: await fetchTenantOffers() });
    } catch (error) {
      const status = errorStatus(error);
      if (status === 401 || status === 403) setState({ phase: 'denied' });
      else if (isOffline() || status === undefined) setState({ phase: 'offline' });
      else setState({ phase: 'error' });
    }
  }, []);

  useEffect(() => {
    void load(); // void: load() records every failure in state
  }, [load]);

  return (
    <Box component="section" aria-labelledby="tenant-offers-heading" aria-busy={state.phase === 'loading'}>
      <Typography id="tenant-offers-heading" variant="h5" component="h2" sx={{ mb: 2 }}>
        {title}
      </Typography>

      {state.phase === 'loading' && (
        <Stack spacing={1} role="status" aria-label="Loading approved offers">
          <Skeleton variant="rounded" height={96} />
          <Skeleton variant="rounded" height={96} />
        </Stack>
      )}

      {state.phase === 'offline' && (
        <Alert severity="info" action={<Button color="inherit" onClick={() => void load()}>Retry</Button>}>
          You are offline. Approved offers will load when you reconnect; nothing was changed.
        </Alert>
      )}

      {state.phase === 'denied' && (
        <Alert severity="info">You do not have access to commercial offers for this school.</Alert>
      )}

      {state.phase === 'error' && (
        <Alert severity="error" action={<Button color="inherit" onClick={() => void load()}>Retry</Button>}>
          <AlertTitle>Offers could not be loaded</AlertTitle>
          No offer has been changed. Retry, or <SupportLink /> if this continues.
        </Alert>
      )}

      {state.phase === 'ready' && state.result.kind === 'unavailable' && (
        <Alert severity="info" role="status">
          <AlertTitle>{NO_APPROVED_OFFER_TEXT}</AlertTitle>
          BrightPath arranges commercial terms for each school. <SupportLink /> to request an offer.
        </Alert>
      )}

      {state.phase === 'ready' && state.result.kind === 'offers' && (
        <Stack spacing={2}>
          {state.result.offers.map((entry) => (
            <OfferCard key={entry.offer.id} entry={entry} />
          ))}
        </Stack>
      )}
    </Box>
  );
}
