/**
 * /students/enrol — BP-ENROLMENT-CREATE-001, single learner (J002). Presentation
 * authority is the live projection only; the backend re-checks every call. The
 * school's prerequisite policy is managed by the existing EnrolmentPolicyPanel.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits, soleGrantSchool } from '@/pages/admin/role-grants/grant-access';
import { fetchGrants } from '@/pages/admin/role-grants/grants-api';
import { EnrolmentPolicyPanel, type PolicyView } from '@/pages/academic/EnrolmentPolicyPanel';
import { backendApi } from '@/lib/api/backend-api-client';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { EnrolChoices } from './EnrolChoices';
import { KindChoice } from './KindChoice';
import { ReadFailure } from './ReadFailure';
import { useEnrolLearner, type EnrolDetails } from './useEnrolLearner';
import { ENROL_COPY as C } from './enrol.strings';

const OPERATION = 'BP-ENROLMENT-CREATE-001';
const targetSx = { minBlockSize: 48 } as const;

function deviceToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const emptyDetails = (): EnrolDetails => ({ learnerId: '', cohortId: '', kind: '', effectiveFrom: deviceToday() });

export default function EnrolLearnerPage() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const projection = useCapabilityProjection();
  const allowed = projectionAdmits(projection, OPERATION);
  const profileSchool = getCurrentOrganizationId();
  const ownGrants = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () => fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: allowed && !profileSchool && !!profile?.id,
    staleTime: 0,
  });
  const organizationId = profileSchool ?? (ownGrants.data ? soleGrantSchool(ownGrants.data.data) : null);
  const policy = useQuery({
    queryKey: ['enrol-published-policy', organizationId],
    queryFn: async () =>
      (await backendApi.get<{ policy: PolicyView | null }>('/enrolment-prerequisite-policies/published')).data,
    enabled: allowed && !!organizationId,
    staleTime: 0,
    retry: false,
  });
  const [justPublished, setJustPublished] = useState<PolicyView | null>(null);
  const inForce = justPublished ?? policy.data?.policy ?? null;
  const kinds = inForce?.prerequisite_kinds ?? [];
  const online = useOnlineStatus();
  const flow = useEnrolLearner(allowed ? organizationId : null);
  const [details, setDetails] = useState<EnrolDetails>(emptyDetails);
  const enrolled = flow.state.kind === 'enrolled';
  const busy = flow.state.kind === 'busy';
  useUnsavedInputGuard(
    !enrolled && !!(details.learnerId || details.cohortId || details.kind),
    JSON.stringify(details),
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
        {ownGrants.isError ? (
          <ReadFailure error={ownGrants.error} retry={() => void ownGrants.refetch()} />
        ) : (
          <Alert severity="info">{ownGrants.isLoading ? C.loading : C.noSchool}</Alert>
        )}
      </Box>
    );
  }

  const change = (patch: Partial<EnrolDetails>) => {
    setDetails((current) => ({ ...current, ...patch }));
    if (flow.state.kind === 'problem') flow.reset();
  };
  const complete =
    !!details.learnerId && !!details.cohortId && kinds.includes(details.kind) && !!details.effectiveFrom;
  const another = () => {
    setDetails(emptyDetails());
    flow.reset();
  };

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto', p: { xs: 1, sm: 3 } }}>
      <Paper component="section" aria-labelledby="enrol-learner-title" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          <Typography id="enrol-learner-title" variant="h5" component="h1">{C.title}</Typography>
          <Typography>{C.intro}</Typography>
          {!online ? <Alert severity="warning">{C.offline}</Alert> : null}
          <EnrolChoices
            organizationId={organizationId}
            learnerId={details.learnerId}
            cohortId={details.cohortId}
            disabled={busy || enrolled}
            onLearner={(learnerId) => change({ learnerId })}
            onCohort={(cohortId) => change({ cohortId })}
          />
          <KindChoice
            read={policy}
            kinds={kinds}
            value={details.kind}
            disabled={busy || enrolled}
            onKind={(kind) => change({ kind })}
          />
          <TextField
            type="date"
            label={C.effective}
            value={details.effectiveFrom}
            disabled={busy || enrolled}
            onChange={(event) => change({ effectiveFrom: event.target.value })}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {flow.state.kind === 'problem' ? (
            <Alert severity={flow.state.severity} role="alert">{flow.state.message}</Alert>
          ) : null}
          {flow.state.kind === 'enrolled' ? (
            <Alert severity="success" role="status">
              {C.enrolled(flow.state.membership.effective_from, flow.state.membership.status)}
            </Alert>
          ) : null}
          {enrolled ? (
            <Button variant="contained" onClick={another} sx={targetSx}>{C.another}</Button>
          ) : (
            <Button
              variant="contained"
              onClick={() => void flow.enrol(details)}
              disabled={!online || busy || !complete}
              sx={targetSx}
            >
              {busy ? C.saving : C.save}
            </Button>
          )}
          <Divider />
          <EnrolmentPolicyPanel organizationId={organizationId} onPublished={setJustPublished} />
        </Stack>
      </Paper>
    </Box>
  );
}
