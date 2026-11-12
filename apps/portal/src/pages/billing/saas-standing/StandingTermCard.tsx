import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  formatExactAmount,
  subscriptionStatusLabel,
  type SubscriptionStanding,
} from '@/lib/api/saas-lifecycle';
import { LifecycleStatusChip } from './LifecycleStatusChip';
import { ZonedTime } from './ZonedTime';

interface StandingTermCardProps {
  standing: SubscriptionStanding;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      component="div"
      sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '12rem 1fr' }, gap: { xs: 0.25, sm: 2 } }}
    >
      <Typography component="dt" variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" variant="body1" sx={{ m: 0, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}

/** Current term, effective dates (with zone and offset), status with text. */
export function StandingTermCard({ standing }: StandingTermCardProps) {
  const status = subscriptionStatusLabel(standing.status);
  const term = standing.current_term;
  const amount = term ? formatExactAmount(term.amount, term.currency) : null;

  return (
    <Card variant="outlined" component="section" aria-labelledby="saas-term-heading">
      <CardContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, mb: 2 }}
        >
          <Typography id="saas-term-heading" component="h2" variant="h6">
            Current term
          </Typography>
          <LifecycleStatusChip label={status.label} tone={status.tone} context="Subscription status" />
        </Stack>

        {term ? (
          <Stack component="dl" spacing={1.5} sx={{ m: 0 }}>
            <Row label="Term number">{term.term_no}</Row>
            <Row label="Starts">
              <ZonedTime iso={term.starts_at} timeZone={standing.timezone} />
            </Row>
            <Row label="Ends">
              <ZonedTime iso={term.ends_at} timeZone={standing.timezone} />
            </Row>
            <Row label="Amount">{amount ?? 'Amount unavailable'}</Row>
            {standing.policy_version && <Row label="Policy version">{standing.policy_version}</Row>}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No current term is recorded for this subscription.
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
