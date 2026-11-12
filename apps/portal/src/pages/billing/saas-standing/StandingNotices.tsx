import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  MINIMUM_RIGHTS_STATUSES,
  MINIMUM_RIGHTS_TEXT,
  formatExactAmount,
  type CancellationRecord,
  type StandingCancellation,
  type SubscriptionStanding,
} from '@/lib/api/saas-lifecycle';
import { ZonedTime } from './ZonedTime';

/** Online-only banner: billing has no offline-capable portion and nothing is queued. */
export function OnlineOnlyBanner() {
  return (
    <Alert severity="warning" role="status" data-testid="saas-offline-banner">
      <AlertTitle>You are offline</AlertTitle>
      Billing changes need a connection. Nothing is saved to send later; reconnect, then try again.
    </Alert>
  );
}

/** Minimum-rights banner during past-due or suspension (FR-010, O-93-2). */
export function MinimumRightsBanner() {
  return (
    <Alert severity="warning" data-testid="saas-minimum-rights-banner">
      <AlertTitle>Minimum access while payment is being resolved</AlertTitle>
      {MINIMUM_RIGHTS_TEXT}
    </Alert>
  );
}

interface StandingNoticesProps {
  standing: SubscriptionStanding;
}

/** Policy-derived notices, minimum-rights banner and indeterminate payment state. */
export function StandingNotices({ standing }: StandingNoticesProps) {
  const payment = standing.payment;
  const confirming = payment?.status === 'indeterminate' || payment?.status === 'pending';
  const showMinimumRights = MINIMUM_RIGHTS_STATUSES.includes(standing.status);

  return (
    <Stack spacing={2}>
      {showMinimumRights && <MinimumRightsBanner />}
      {confirming && (
        <Alert severity="info" role="status" data-testid="saas-payment-confirming">
          <AlertTitle>Your payment is being confirmed. Your access is not affected.</AlertTitle>
          {payment?.next_check_at ? (
            <>
              Next check: <ZonedTime iso={payment.next_check_at} timeZone={standing.timezone} />
            </>
          ) : (
            'BrightPath will confirm it as soon as the outcome is known.'
          )}
        </Alert>
      )}
      {standing.notices.map((notice) => (
        <Alert key={`${notice.code}-${notice.effective_at ?? ''}`} severity="info">
          {notice.message}
          {notice.effective_at && (
            <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
              Effective: <ZonedTime iso={notice.effective_at} timeZone={standing.timezone} />
            </Box>
          )}
        </Alert>
      ))}
    </Stack>
  );
}

interface CancellationSummaryProps {
  cancellation: StandingCancellation | CancellationRecord;
  timeZone: string;
}

/**
 * Recorded cancellation and its billing consequences, one line per currency;
 * amounts are never added across currencies.
 */
export function CancellationSummary({ cancellation, timeZone }: CancellationSummaryProps) {
  const currencies = cancellation.billing_consequences?.currencies ?? [];
  return (
    <Alert severity="info" data-testid="saas-cancellation-summary" tabIndex={-1} id="saas-cancellation-summary">
      <AlertTitle>
        Cancellation takes effect on <ZonedTime iso={cancellation.effective_at} timeZone={timeZone} />. No refund is
        implied.
      </AlertTitle>
      <Typography variant="body2">
        Your school, its users and its data are kept. Nothing is archived or deleted by cancelling.
      </Typography>
      {currencies.length > 0 && (
        <Box component="ul" sx={{ pl: 2.5, mt: 1, mb: 0 }} aria-label="Billing consequences by currency">
          {currencies.map((c) => (
            <li key={c.currency}>
              {c.currency}: settled {formatExactAmount(c.settled, c.currency) ?? c.settled}; still being confirmed{' '}
              {formatExactAmount(c.outstanding, c.currency) ?? c.outstanding} (stays reconcilable); refunded{' '}
              {formatExactAmount(c.refunded, c.currency) ?? c.refunded}; forgiven{' '}
              {formatExactAmount(c.forgiven, c.currency) ?? c.forgiven}
            </li>
          ))}
        </Box>
      )}
    </Alert>
  );
}
