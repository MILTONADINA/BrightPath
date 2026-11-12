import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  SAAS_OPERATION,
  classifyLifecycleError,
  fetchSubscriptionStanding,
  isOperationAdmitted,
  lifecycleErrorMessage,
  type CancellationRecord,
} from '@/lib/api/saas-lifecycle';
import { CancelSubscriptionFlow } from './CancelSubscriptionFlow';
import { CancellationSummary, OnlineOnlyBanner, StandingNotices } from './StandingNotices';
import { StandingTermCard } from './StandingTermCard';

const SUBSCRIPTION_STANDING_QUERY_KEY = ['saas-lifecycle', 'subscription-standing'] as const;

function LoadingSkeleton() {
  return (
    <Stack spacing={2} role="status" aria-label="Loading subscription" data-testid="saas-standing-loading">
      <Skeleton variant="rounded" height={56} />
      <Skeleton variant="rounded" height={180} />
    </Stack>
  );
}

/**
 * Tenant billing standing (feature 93 Screen Requirements (1)).
 * Reads GET /subscription/standing; the cancel control renders only when the
 * server admits saas.subscription.cancel, and disappears (never greyed) on a
 * server denial. No free plan is ever invented for an empty response.
 */
export default function SubscriptionStandingPage() {
  const isOnline = useOnlineStatus();
  const [cancelDenied, setCancelDenied] = useState(false);
  const [stale, setStale] = useState(false);
  const [record, setRecord] = useState<CancellationRecord | null>(null);

  const query = useQuery({
    queryKey: SUBSCRIPTION_STANDING_QUERY_KEY,
    queryFn: fetchSubscriptionStanding,
    retry: false,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (record) document.getElementById('saas-cancellation-summary')?.focus();
  }, [record]);

  const reload = () => {
    setStale(false);
    void query.refetch(); // refetch resolves; errors surface through query.error
  };

  let body: JSX.Element;
  if (query.isPending) {
    body = <LoadingSkeleton />;
  } else if (query.isError) {
    const failure = classifyLifecycleError(query.error);
    body =
      failure.kind === 'denied' ? (
        <Alert severity="info" data-testid="saas-standing-denied">
          This feature is not available.
        </Alert>
      ) : (
        <Alert
          severity="error"
          role="alert"
          data-testid="saas-standing-error"
          action={
            <Button color="inherit" onClick={reload} sx={{ minHeight: 48 }}>
              Try again
            </Button>
          }
        >
          {failure.kind === 'not_confirmed'
            ? 'We could not load your subscription. Check your connection and try again.'
            : lifecycleErrorMessage(failure)}
        </Alert>
      );
  } else if (!query.data.subscription) {
    body = (
      <Alert severity="info" data-testid="saas-standing-empty">
        <AlertTitle>No subscription - contact BrightPath</AlertTitle>
        Your school has no subscription on record. Contact BrightPath support to set one up.
      </Alert>
    );
  } else {
    const standing = query.data.subscription;
    const cancellation = record ?? standing.cancellation;
    const canCancel =
      !cancelDenied && !cancellation && isOperationAdmitted(standing.admitted_operations, SAAS_OPERATION.cancel);
    body = (
      <Stack spacing={2.5}>
        <StandingNotices standing={standing} />
        <StandingTermCard standing={standing} />
        {cancellation && <CancellationSummary cancellation={cancellation} timeZone={standing.timezone} />}
        {canCancel && (
          <CancelSubscriptionFlow
            standing={standing}
            isOnline={isOnline}
            onDenied={() => setCancelDenied(true)}
            onConflict={() => setStale(true)}
            onCompleted={setRecord}
          />
        )}
      </Stack>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, maxWidth: 880, mx: 'auto', px: 2, py: 3 }}>
      <Box>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
          Subscription
        </Typography>
        <Typography color="text.secondary">Your school&apos;s BrightPath subscription and billing standing.</Typography>
      </Box>
      {!isOnline && <OnlineOnlyBanner />}
      {stale && (
        <Alert
          severity="warning"
          role="alert"
          data-testid="saas-standing-conflict"
          action={
            <Button color="inherit" onClick={reload} sx={{ minHeight: 48 }}>
              Reload
            </Button>
          }
        >
          Your subscription changed since this page loaded. Reload to see the latest details, then try again.
        </Alert>
      )}
      {body}
    </Box>
  );
}
