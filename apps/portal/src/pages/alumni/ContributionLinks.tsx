// J175: the holder of the stored grant alumni.contribution.link-finance picks a
// collected payment of the school and links it. The server decides again.

import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { alumniErrorCode, classifyAlumniOecError } from '@/lib/api/alumni-onboarding';
import { linkIntents, linkPayment, listLinkablePayments, type LinkablePayment } from '@/lib/api/contribution-links';
import { TOUCH_TARGET_SX } from './fund-allocation/AlumniOutcomeAlert.helpers';
import { ReadFailure } from './fund-allocation/SettlementPicker';

export default function ContributionLinks() {
  const { getCurrentOrganizationId, profile } = useAuth();
  const school = getCurrentOrganizationId?.();
  const projection = useCapabilityProjection();
  // Above the keyed list: a school left and re-entered keeps its intent ids.
  const [intents] = useState(linkIntents);
  const held = projection.status === 'ready' && projection.admitted.has('alumni.contribution.link-finance');
  if (!school || !profile?.id || !held) {
    return <Alert severity="info">Contribution links are unavailable for this school.</Alert>;
  }
  // Keyed by person and school: no page, message or intent crosses either.
  return <PaymentList key={`${profile.id}:${school}`} school={school} person={profile.id} intents={intents} />;
}

function refusalText(error: unknown): string {
  const code = alumniErrorCode(error);
  if (code === 'finance_reference_already_linked') return 'This payment is already linked to a contribution.';
  if (code === 'SECURITY.STEP_UP.REQUIRED') return 'Confirm your identity, then link the payment again.';
  if (classifyAlumniOecError(error).kind === 'indeterminate') {
    return 'Outcome unknown. Link the same payment again to check its status.';
  }
  return 'The link was refused. Refresh the list and check your access.';
}

interface PaymentListProps {
  school: string;
  person: string;
  intents: ReturnType<typeof linkIntents>;
}

function PaymentList({ school, person, intents }: PaymentListProps) {
  const [pages, setPages] = useState<string[]>([]);
  const after = pages[pages.length - 1];
  const query = useQuery({
    queryKey: ['linkable-payments', school, person, after],
    queryFn: () => listLinkablePayments(school, after),
    retry: false,
    gcTime: 0,
  });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function link(payment: LinkablePayment) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await linkPayment(payment, intents.intentFor(payment));
      intents.linked(payment);
      setNotice(`Payment ${payment.receipt_number} linked to ${payment.alumni_name ?? 'the alumnus'}.`);
      await query.refetch();
    } catch (failure) {
      setError(refusalText(failure));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const next = query.data?.next_cursor;
  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Contribution links
      </Typography>
      <Typography>Link a collected payment to the alumnus who made it.</Typography>
      {notice && (
        <Alert role="status" severity="success">
          {notice}
        </Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {query.isPending || query.isFetching ? (
        <CircularProgress aria-label="Loading payments" />
      ) : query.isError ? (
        <ReadFailure error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {!query.data.data.length && <Typography>No payment is waiting to be linked on this page.</Typography>}
          {query.data.data.map((payment) => (
            <Box key={payment.finance_settlement_id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <Typography component="h2" variant="h6">
                {payment.alumni_name ?? 'Name not recorded'}
              </Typography>
              <Typography>
                {payment.receipt_number} · {payment.payment_date} · {payment.amount} {payment.currency}
              </Typography>
              <Button
                disabled={busy}
                sx={TOUCH_TARGET_SX}
                aria-label={`Link payment ${payment.receipt_number}`}
                onClick={() => void link(payment)}
              >
                Link payment
              </Button>
            </Box>
          ))}
          <Stack direction="row">
            <Button sx={TOUCH_TARGET_SX} disabled={busy || !pages.length} onClick={() => setPages(pages.slice(0, -1))}>
              Previous
            </Button>
            <Button sx={TOUCH_TARGET_SX} disabled={busy || !next} onClick={() => next && setPages([...pages, next])}>
              Next
            </Button>
          </Stack>
        </>
      )}
    </Stack>
  );
}
