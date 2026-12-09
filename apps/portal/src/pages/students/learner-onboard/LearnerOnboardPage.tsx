/**
 * /students/onboard — BP-LEARNER-ONBOARD-001 (LB-06-F01 Path 1, list A row 50).
 * The school administrator types one learner, checks the details (no effect),
 * then saves: POST /schools/{organizationId}/learner-onboarding creates the learner
 * record by school learner number (no membership; placing the learner in a class is
 * BP-ENROLMENT-CREATE-001). The class list is GET /academic/cohorts. Presentation
 * authority is the live projection only; the backend re-checks every call. Online
 * only: nothing is queued.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits, soleGrantSchool } from '@/pages/admin/role-grants/grant-access';
import { fetchGrants } from '@/pages/admin/role-grants/grants-api';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { listPublishedCohorts } from '@/lib/api/learner-onboard';
import { LEARNER_ONBOARD_COPY as C } from './learner-onboard.strings';
import { LearnerOnboardFields } from './LearnerOnboardFields';
import { detailsKey, useLearnerOnboard, type LearnerOnboardDetails } from './useLearnerOnboard';
import { LearnerOnboardOutcome } from './LearnerOnboardOutcome';
import {
  emptyDetails,
  LEARNER_ONBOARD_OPERATION,
  learnerOnboardDetailsComplete,
} from './learner-onboard-model';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';

const targetSx = { minBlockSize: 48 } as const;

export default function LearnerOnboardPage() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const projection = useCapabilityProjection();
  const allowed = projectionAdmits(projection, LEARNER_ONBOARD_OPERATION);
  const profileSchool = getCurrentOrganizationId();
  const ownGrants = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () =>
      fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: allowed && !profileSchool && !!profile?.id,
    staleTime: 0,
  });
  const organizationId =
    profileSchool ?? (ownGrants.data ? soleGrantSchool(ownGrants.data.data) : null);
  const online = useOnlineStatus();
  const cohorts = useQuery({
    queryKey: ['learner-onboard-cohorts', organizationId],
    queryFn: listPublishedCohorts,
    enabled: allowed && !!organizationId,
    staleTime: 60_000,
  });
  const flow = useLearnerOnboard(allowed ? organizationId : null);
  const [baseline, setBaseline] = useState<LearnerOnboardDetails>(emptyDetails);
  const [details, setDetails] = useState<LearnerOnboardDetails>(baseline);
  const [showErrors, setShowErrors] = useState(false);
  // The default date is clean, but changing only that date is still an unsaved edit.
  useUnsavedInputGuard(
    flow.state.kind !== 'committed' && detailsKey(details) !== detailsKey(baseline),
    detailsKey(details)
  );

  if (!allowed) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Alert severity="error" role="alert">
          <AlertTitle>{C.deniedTitle}</AlertTitle>
          {C.denied}
        </Alert>
      </Box>
    );
  }
  if (!organizationId) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Alert severity="info">{C.noSchool}</Alert>
      </Box>
    );
  }

  const { state } = flow;
  const busy = state.kind === 'busy';
  const complete = learnerOnboardDetailsComplete(details);
  const key = detailsKey(details);
  const validatedNow = state.kind === 'validated' && state.key === key;
  const committed = state.kind === 'committed';

  const change = (next: LearnerOnboardDetails) => {
    setDetails(next);
    if (state.kind !== 'idle' && state.kind !== 'busy') flow.reset();
  };
  const onValidate = () => {
    setShowErrors(true);
    if (complete && online && !busy) void flow.validate(details);
  };
  const onCommit = () => {
    if (validatedNow && online && !busy) void flow.commit(details);
  };
  const onRetry = () => {
    if (state.kind === 'indeterminate')
      void (state.mode === 'commit' ? flow.commit(details) : flow.validate(details));
  };
  const startAnother = () => {
    const empty = emptyDetails();
    setBaseline(empty);
    setDetails(empty);
    setShowErrors(false);
    flow.reset();
  };

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto', p: { xs: 1, sm: 3 } }}>
      <Paper
        component="section"
        aria-labelledby="learner-onboard-title"
        sx={{ p: { xs: 2, sm: 3 } }}
      >
        <Stack spacing={2}>
          <Typography id="learner-onboard-title" variant="h5" component="h1">
            {C.title}
          </Typography>
          <Typography>{C.intro}</Typography>
          {!online ? <Alert severity="warning">{C.offline}</Alert> : null}
          {cohorts.isPending ? (
            <Skeleton variant="rounded" height={56} aria-label={C.loading} />
          ) : cohorts.isError ? (
            <Alert
              severity="error"
              role="alert"
              action={<Button onClick={() => void cohorts.refetch()}>{C.retry}</Button>}
            >
              {C.cohortsFailed}
            </Alert>
          ) : cohorts.data.cohorts.length === 0 ? (
            <Alert severity="info">{C.noCohorts}</Alert>
          ) : (
            <>
              {cohorts.data.truncated ? (
                <Alert severity="warning">{C.cohortsTruncated}</Alert>
              ) : null}
              <LearnerOnboardFields
                value={details}
                cohorts={cohorts.data.cohorts}
                disabled={busy || committed}
                showErrors={showErrors}
                onChange={change}
              />
              {showErrors && !complete ? <Alert severity="error">{C.required}</Alert> : null}
              <LearnerOnboardOutcome
                state={state}
                learnerNumber={details.learner_number.trim()}
                onRetry={onRetry}
              />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                {committed ? (
                  <Button variant="contained" onClick={startAnother} sx={targetSx}>
                    {C.addAnother}
                  </Button>
                ) : (
                  <>
                    <Button
                      variant="outlined"
                      onClick={onValidate}
                      disabled={!online || busy}
                      sx={targetSx}
                    >
                      {busy && state.mode === 'validate' ? C.validating : C.validate}
                    </Button>
                    <Button
                      variant="contained"
                      onClick={onCommit}
                      disabled={!online || busy || !validatedNow}
                      sx={targetSx}
                    >
                      {busy && state.mode === 'commit' ? C.committing : C.commit}
                    </Button>
                  </>
                )}
              </Stack>
            </>
          )}
        </Stack>
      </Paper>
    </Box>
  );
}
