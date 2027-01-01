/**
 * FR-001 / FR-002 / US-49.1: the outcome-tile section mounted on the alumni
 * dashboards. Administrative counts elsewhere on the dashboard are Records,
 * not Outcomes. Measures the backend used to answer with zero placeholders
 * (`mentors: 0`, `publicProfiles: 0`) have no approved definition and read
 * "Not measured" here. Activated measures come from the school's paged list.
 */
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { getAlumniMetric } from '@/lib/api/alumni-outcomes';
import { listAlumniMetrics } from '@/lib/api/alumni-outcome-lists';
import { MetricTile } from './MetricTile';
import { MetricAdminActions } from './MetricAdminActions';
import { MetricActivationForm } from './MetricActivationForm';
import { OutcomeErrorNotice, OutcomeStateNotice } from './OutcomeStates';
import { useOutcomeScope } from './OutcomeStates.helpers';

/** Measures shown as zero placeholders before feature 49; no definition exists. */
const UNDEFINED_OUTCOME_MEASURES = ['Mentors', 'Public profiles', 'Employment outcome'] as const;

interface SessionMetric {
  id: string;
  name: string;
  version: number;
  withdrawn: boolean;
}

function ActiveMetricTile({
  orgId, metric, isAdmin, isOnline, onChange,
}: {
  orgId: string;
  metric: SessionMetric;
  isAdmin: boolean;
  isOnline: boolean;
  onChange: (next: SessionMetric) => void;
}) {
  const query = useQuery({
    queryKey: ['alumni-outcomes', 'metric', orgId, metric.id, metric.version],
    queryFn: () => getAlumniMetric(orgId, metric.id),
    enabled: isOnline,
    retry: false,
  });
  if (!isOnline) return <OutcomeStateNotice state="offline" label={metric.name} />;
  if (query.isPending) return <OutcomeStateNotice state="loading" label={metric.name} />;
  if (query.isError) {
    return <OutcomeErrorNotice error={query.error} label={metric.name} onRetry={() => void query.refetch()} />;
  }
  const version = query.data.version ?? metric.version;
  return (
    <MetricTile
      title={metric.name}
      metric={query.data}
      withdrawn={metric.withdrawn}
      isAdmin={isAdmin}
      actions={isAdmin ? (
        <MetricAdminActions
          orgId={orgId}
          metricId={metric.id}
          version={version}
          withdrawn={metric.withdrawn || query.data.state === 'WITHDRAWN'}
          onWithdrawn={(v) => onChange({ ...metric, version: v, withdrawn: true })}
          onKillSwitch={(v) => onChange({ ...metric, version: v })}
        />
      ) : undefined}
    />
  );
}

export function AlumniOutcomeTilesSection() {
  const { orgId, isAdmin, isOnline } = useOutcomeScope();
  const [overrides, setOverrides] = useState<Record<string, SessionMetric>>({});
  const listed = useInfiniteQuery({
    queryKey: ['alumni-outcomes', 'metrics', orgId],
    queryFn: ({ pageParam }) => listAlumniMetrics(orgId as string, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: !!orgId && isOnline,
    retry: false,
  });
  const metrics: SessionMetric[] = (listed.data?.pages ?? [])
    .flatMap((page) => page.data ?? [])
    .map((row) => {
      const local = overrides[`${orgId}:${row.id}`];
      return local && local.version > row.version
        ? local
        : { id: row.id, name: row.name, version: row.version, withdrawn: row.state === 'WITHDRAWN' };
    });
  const [showForm, setShowForm] = useState(false);

  const onActivated = () => {
    setShowForm(false);
    void listed.refetch();
  };
  const replace = (next: SessionMetric) =>
    setOverrides((all) => ({ ...all, [`${orgId}:${next.id}`]: next }));

  return (
    <Box component="section" aria-labelledby="alumni-outcomes-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography id="alumni-outcomes-heading" component="h2" variant="h6">Alumni outcomes</Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <Link component={RouterLink} to="/alumni/outcomes/employment" sx={{ minHeight: 24, display: 'inline-flex', alignItems: 'center' }}>
            Employment outcomes report
          </Link>
          <Link component={RouterLink} to="/alumni/outcomes/geography" sx={{ minHeight: 24, display: 'inline-flex', alignItems: 'center' }}>
            Alumni geography
          </Link>
          <Link component={RouterLink} to="/alumni/journeys" sx={{ minHeight: 24, display: 'inline-flex', alignItems: 'center' }}>
            Alumni journeys
          </Link>
          <Link component={RouterLink} to="/alumni/outcomes/receipts/enter" sx={{ minHeight: 24, display: 'inline-flex', alignItems: 'center' }}>
            Enter outcome receipts
          </Link>
          <Link component={RouterLink} to="/alumni/outcomes/receipts/verify" sx={{ minHeight: 24, display: 'inline-flex', alignItems: 'center' }}>
            Verify outcome receipts
          </Link>
        </Box>
      </Box>
      <Typography variant="body2" color="text.secondary">
        Counts labelled Records are administrative records, not outcomes. An outcome is shown only with its
        denominator, nonresponse, window and as-of date.
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
        {UNDEFINED_OUTCOME_MEASURES.map((title) => (
          <MetricTile key={title} title={title} metric={null} isAdmin={isAdmin} />
        ))}
        {orgId && metrics.map((m) => (
          <ActiveMetricTile key={m.id} orgId={orgId} metric={m} isAdmin={isAdmin} isOnline={isOnline} onChange={replace} />
        ))}
      </Box>
      {listed.isError && (
        <OutcomeErrorNotice error={listed.error} label="the measures" onRetry={() => void listed.refetch()} />
      )}
      {listed.hasNextPage && (
        <Box>
          <Button onClick={() => void listed.fetchNextPage()}>More measures</Button>
        </Box>
      )}
      {isAdmin && !orgId && <OutcomeStateNotice state="no-scope" label="alumni outcomes" />}
      {isAdmin && orgId && (
        <Box>
          <Button variant="outlined" onClick={() => setShowForm((v) => !v)} aria-expanded={showForm} sx={{ minHeight: 36 }}>
            {showForm ? 'Close metric form' : 'Activate a metric definition'}
          </Button>
          {showForm && (
            <Box sx={{ mt: 2 }}>
              {isOnline
                ? <MetricActivationForm orgId={orgId} onActivated={onActivated} />
                : <Alert severity="warning">You are offline. Nothing is saved locally; activate when connected.</Alert>}
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}
