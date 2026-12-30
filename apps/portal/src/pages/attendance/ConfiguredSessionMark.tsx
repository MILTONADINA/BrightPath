/**
 * Mark a configured attendance session (feature 31: US-31.2, FR-006, FR-007,
 * FR-017). The teacher chooses a cohort, a local date and a configured session
 * from the published policy; the roster starts UNMARKED; every learner is
 * marked deliberately; one commit with a stable intent returns the server's
 * effect_id. Without a published policy no session can be opened (no default).
 * After the commit, each committed mark offers "Correct with reason"
 * (BP-ATTENDANCE-CORRECT-001), which appends a version and never edits it.
 */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import { UX_OUTCOME_CODES } from '@/components/states/view-state/outcomeFromCode';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { useStableTenantDay } from '@/hooks/useStableTenantDay';
import {
  type AttendancePolicyVersion,
  getCurrentPolicy,
  listMarkableCohorts,
  readAttendanceRefusal,
} from '@/lib/api/attendance-configured';
import { SessionPicker, type CohortOption } from './configured/SessionPicker';
import { RosterMarkList } from './configured/RosterMarkList';
import { CommitPanel } from './configured/CommitPanel';
import { CommittedMarksCorrection } from './configured/CommittedMarksCorrection';
import { useConfiguredMarking } from './configured/useConfiguredMarking';
import { useGuardedLeave, useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';

type LoadState = 'loading' | 'ready' | 'failed' | 'unavailable';

/** The codes that say this school's release does not offer the read. */
const NOT_IN_RELEASE: ReadonlySet<string> = new Set([
  UX_OUTCOME_CODES.OPERATION_DISABLED,
  UX_OUTCOME_CODES.LEGACY_AUTHORITY_UNAVAILABLE,
]);

/** Classes the caller may mark; the one read that also names them (BM-229). */
async function loadCohorts(): Promise<CohortOption[]> {
  return (await listMarkableCohorts()).map(({ id, name }) => ({ id, label: name }));
}

export default function ConfiguredSessionMark() {
  const [searchParams] = useSearchParams();
  const { locale, isLoading: tenantConfigLoading } = useTenantConfig();
  const today =
    useStableTenantDay(locale.timezone, searchParams.get('date'), !tenantConfigLoading) ?? '';
  const [policy, setPolicy] = useState<AttendancePolicyVersion | null>(null);
  const [cohorts, setCohorts] = useState<CohortOption[]>([]);
  const [load, setLoad] = useState<LoadState>('loading');
  const [attempt, setAttempt] = useState(0);
  const { state, open, setMark, commit, reload } = useConfiguredMarking();
  // Marks the teacher set and has not committed. Server statuses are only read after a commit.
  useUnsavedInputGuard(
    !state.committed &&
      state.session?.status !== 'committed' &&
      Object.values(state.marks).some((mark) => mark !== 'UNMARKED'),
    JSON.stringify(state.marks)
  );
  const guardedLeave = useGuardedLeave();

  useEffect(() => {
    let live = true;
    Promise.all([getCurrentPolicy(), loadCohorts()])
      .then(([current, options]) => {
        if (!live) return;
        setPolicy(current);
        setCohorts(options);
        setLoad('ready');
      })
      .catch((error: unknown) => {
        if (!live) return;
        const refused = NOT_IN_RELEASE.has(readAttendanceRefusal(error)?.code ?? '');
        setLoad(refused ? 'unavailable' : 'failed');
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const configuredSessionIds = useMemo(
    () => policy?.configuration?.sessions.map((s) => s.id) ?? [],
    [policy]
  );
  const enabledStatuses = policy?.configuration?.statuses ?? [];
  const sessionPolicyMatches = !state.session || state.session.policy_version_id === policy?.id;
  const editable = ['ready', 'conflict', 'indeterminate'].includes(state.phase);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Mark attendance"
        description="Open the configured session, mark every learner, then commit once."
      />
      {load === 'loading' && <CircularProgress aria-label="Loading" />}
      {load === 'failed' && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button
              color="inherit"
              sx={{ minHeight: 48 }}
              onClick={() => {
                setLoad('loading');
                setAttempt((n) => n + 1);
              }}
            >
              Retry
            </Button>
          }
        >
          Could not load. Try again.
        </Alert>
      )}
      {load === 'unavailable' && (
        <Alert severity="info">This is not available in your school&apos;s release.</Alert>
      )}
      {load === 'ready' && !policy && (
        <Alert severity="warning" data-testid="no-policy">
          Your school has not published an attendance policy, so no session can be opened yet.
        </Alert>
      )}
      {load === 'ready' && policy && today && (
        <Card>
          <CardContent>
            <SessionPicker
              cohorts={cohorts}
              configuredSessionIds={configuredSessionIds}
              defaultDate={today}
              initialCohortId={searchParams.get('cohort') ?? undefined}
              busy={state.phase === 'loading' || state.phase === 'committing'}
              onOpen={(req) => void guardedLeave(() => open(req))}
            />
          </CardContent>
        </Card>
      )}
      {state.phase === 'loading' && <CircularProgress aria-label="Loading session" />}
      {state.session && (
        <Card>
          <CardContent>
            <Typography variant="h6">
              {state.session.configured_session_id} · {state.session.session_date}
            </Typography>
            <Typography variant="body2" color="text.secondary" data-testid="session-versions">
              Roster version {state.session.roster_version} · policy version{' '}
              {state.session.policy_version_id.slice(0, 8)}
            </Typography>
            {!sessionPolicyMatches && (
              <Alert severity="warning" sx={{ mt: 1 }}>
                This session was opened under an earlier attendance policy.
              </Alert>
            )}
            <RosterMarkList
              learners={state.learners}
              marks={state.marks}
              enabledStatuses={enabledStatuses}
              disabled={!editable}
              onMark={setMark}
            />
            <CommitPanel
              state={state}
              onCommit={() => void commit()}
              onReload={() => void reload()}
            />
            {state.phase === 'committed' && state.committed && (
              <CommittedMarksCorrection
                commit={state.committed}
                learners={state.learners}
                marks={state.marks}
              />
            )}
          </CardContent>
        </Card>
      )}
      {!state.session && state.phase === 'error' && state.errorMessage && (
        <Alert severity="error">{state.errorMessage}</Alert>
      )}
    </Box>
  );
}
