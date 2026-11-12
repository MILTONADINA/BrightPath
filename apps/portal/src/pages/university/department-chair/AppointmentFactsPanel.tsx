/**
 * features/feature-62 FR-018 / US-62.8 (BP-TERTIARY-UNIT-APPOINT-AC-001) on the
 * department-chair Staff Allocation tab: academic-office appointments are
 * shown as facts that grant nothing. Access comes only from a separately
 * issued grant (linked), and an ended or expired office is labelled as
 * refusing office actions because the server rechecks the fact on every
 * request. Online-only (LB-18); read through the NestJS backend only.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { errorCode } from '../structure-versions/structureVersionsApi';
import {
  STATUS_TEXT,
  appointmentStatus,
  fetchAppointmentFacts,
  officeLabel,
  type AppointmentFact,
} from './appointmentFactsApi';

export const GRANT_SCREEN_PATH = '/admin/users-roles';

export function appointmentFactsQueryKey(organizationId: string | null) {
  return ['university', 'appointments', organizationId] as const;
}

/** All loaded appointment facts for one school, keyset-paged by the server. */
export function useAppointmentFacts(organizationId: string | null) {
  return useInfiniteQuery({
    queryKey: appointmentFactsQueryKey(organizationId),
    queryFn: ({ pageParam }) => fetchAppointmentFacts(organizationId as string, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    enabled: !!organizationId,
  });
}

export function NoGrantNotice() {
  return (
    <Alert severity="info">
      An appointment is a fact. It does not grant access. Access is issued separately on the{' '}
      <Link component={RouterLink} to={GRANT_SCREEN_PATH}>
        access grants screen
      </Link>
      .
    </Alert>
  );
}

export function AppointmentFactLine({ fact, now }: { fact: AppointmentFact; now?: Date }) {
  const status = appointmentStatus(fact, now);
  const refused = status !== 'current';
  return (
    <Box data-testid={`appointment-${fact.id}`} sx={{ display: 'grid', gap: 0.5 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          {officeLabel(fact.office_code)} ({fact.unit_kind} version {fact.unit_version_id})
        </Typography>
        <Chip size="small" variant="outlined" label="Grants nothing" />
        <Chip size="small" color={refused ? 'warning' : 'default'} label={STATUS_TEXT[status]} />
      </Box>
      <Typography variant="caption" color="text.secondary">
        Version {fact.version_no}; from {fact.effective_from}
        {fact.effective_to ? ` to ${fact.effective_to}` : ''}
        {fact.ended_at ? `; ended ${fact.ended_at}` : ''}
      </Typography>
    </Box>
  );
}

const READ_FAILURES: Record<string, string> = {
  RELEASE_AUTHORITY_UNAVAILABLE: 'This feature is not turned on for your school.',
  'RELEASE.OPERATION.DISABLED': 'This feature is not turned on for your school.',
};

export function AppointmentFactsPanel({ organizationId, now }: { organizationId: string | null; now?: Date }) {
  const query = useAppointmentFacts(organizationId);
  if (!organizationId) {
    return <Alert severity="warning">Choose a school first. Appointments belong to one school.</Alert>;
  }
  if (query.isLoading) return <CircularProgress size={24} aria-label="Loading appointments" />;
  if (query.isError) {
    const code = errorCode(query.error);
    return (
      <Alert severity="error">
        {(code && READ_FAILURES[code]) ?? 'Appointments could not be loaded. Try again.'}
      </Alert>
    );
  }
  const facts = query.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <Box component="section" aria-label="Office appointments" sx={{ display: 'grid', gap: 1.5 }}>
      <NoGrantNotice />
      {facts.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No office appointments are recorded for this school.
        </Typography>
      ) : (
        facts.map((fact) => (
          <Paper key={fact.id} variant="outlined" sx={{ p: 1.5 }}>
            <AppointmentFactLine fact={fact} now={now} />
          </Paper>
        ))
      )}
      {query.hasNextPage && (
        <Button
          size="small"
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
        >
          Load more appointments
        </Button>
      )}
    </Box>
  );
}
