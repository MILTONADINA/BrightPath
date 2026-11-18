/**
 * FR-002 / US-60.2: protective measures of one case with a countdown to
 * independent review and a 'Record independent review' action (continue,
 * extend or end). A measure is shown as protection, never as a sanction, and
 * its state is written as text (no colour-only meaning).
 */
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import {
  fetchProtectiveMeasures,
  type ConductProtectiveMeasure,
} from '@/lib/api/disciplinary/conduct';
import {
  COPY,
  PROTECTIVE_STATUS_TEXT,
  describeCountdown,
} from './conduct-copy';
import { ConductEmpty, ConductLoading, ConductQueryError } from './ConductStates';
import { ProtectiveMeasureReviewDialog } from './ProtectiveMeasureReviewDialog';

/** Re-render once a minute so the countdown stays current without polling the API. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function humanAction(action: string): string {
  return action.replace(/_/g, ' ');
}

function MeasureRow({
  measure,
  now,
  onReview,
}: {
  measure: ConductProtectiveMeasure;
  now: number;
  onReview: (id: string) => void;
}) {
  const ended = measure.status === 'ended';
  const countdown = describeCountdown(measure.review_by, now);
  const statusText = PROTECTIVE_STATUS_TEXT[measure.status] ?? measure.status;
  return (
    <ListItem disableGutters sx={{ display: 'block' }}>
      <Box
        sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, justifyContent: 'space-between' }}
      >
        <Typography sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
          {humanAction(measure.action)}
        </Typography>
        <Chip
          size="small"
          variant="outlined"
          label={`Status: ${statusText}`}
          color={measure.status === 'active' ? 'default' : 'warning'}
        />
      </Box>
      {!ended && (
        <Typography variant="body2" data-testid={`review-countdown-${measure.id}`}>
          Independent review {countdown} ({new Date(measure.review_by).toLocaleString()}).
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary">
        Ends: {new Date(measure.expires_at).toLocaleString()}
      </Typography>
      {!ended && (
        <Button size="small" variant="outlined" sx={{ mt: 1, minHeight: 44 }} onClick={() => onReview(measure.id)}>
          Record independent review
        </Button>
      )}
    </ListItem>
  );
}

export function ProtectiveMeasurePanel({
  incidentId,
  enabled,
}: {
  incidentId: string;
  enabled: boolean;
}) {
  const now = useMinuteClock();
  const [reviewing, setReviewing] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['conduct', 'protective-measures', incidentId],
    queryFn: () => fetchProtectiveMeasures(incidentId),
    enabled,
    retry: false,
  });

  let body: JSX.Element;
  if (query.isPending) {
    body = <ConductLoading label="Loading protective measures" rows={1} />;
  } else if (query.isError) {
    body = <ConductQueryError error={query.error} onRetry={() => void query.refetch()} />;
  } else if (query.data.length === 0) {
    body = <ConductEmpty text={COPY.noMeasures} />;
  } else {
    body = (
      <List disablePadding aria-label="Protective measures">
        {query.data.map((measure) => (
          <MeasureRow key={measure.id} measure={measure} now={now} onReview={setReviewing} />
        ))}
      </List>
    );
  }

  return (
    <Paper
      variant="outlined"
      component="section"
      aria-labelledby="conduct-protective-title"
      sx={{ p: 2, display: 'grid', gap: 1 }}
    >
      <Box
        component="h2"
        id="conduct-protective-title"
        sx={{ fontSize: '1.125rem', fontWeight: 600, m: 0, display: 'flex', alignItems: 'center', gap: 1 }}
      >
        <ShieldOutlinedIcon aria-hidden="true" />
        {COPY.protectiveTitle}
      </Box>
      <Typography variant="body2" color="text.secondary">{COPY.protectiveNote}</Typography>
      {enabled ? body : null}
      {enabled && reviewing !== null && (
        <ProtectiveMeasureReviewDialog
          measureId={reviewing}
          incidentId={incidentId}
          open
          onClose={() => setReviewing(null)}
        />
      )}
    </Paper>
  );
}
