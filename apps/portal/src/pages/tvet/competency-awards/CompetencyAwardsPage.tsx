/**
 * Competency awards (feature 91, Screen Requirements item 4; FR-012, FR-013,
 * US-91.7). Shows award eligibility under the exact rule in force ("No award
 * rule in force" / "Eligible under rule ...") and a Record decision action for
 * the configured award authority (the backend enforces the capability; a
 * caller without it sees the denied state). Nothing on this page issues an
 * award or a certificate automatically. Online-only.
 *
 * Route '/tvet/competency-awards' is registered by the portal-progress group.
 * The learner and programme may be passed as ?studentId=&programId=.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import {
  useCompetencyAwardDecisions,
  useCompetencyAwardEligibility,
} from '@/hooks/useTvet/competencyAwards';
import {
  UUID_RE,
  type CompetencyAwardDecision,
} from '../competency-attempts/competency-contract';
import {
  COMPETENCY_OFFLINE_COPY,
  describeCompetencyRefusal,
  useCompetencyOnline,
} from '../competency-attempts/competency-copy';
import { AwardDecisionHistory } from './AwardDecisionHistory';
import { latestDecisionId } from './AwardDecisionHistory.helpers';
import { AwardEligibilityPanel } from './AwardEligibilityPanel';
import { RecordAwardDecisionDialog } from './RecordAwardDecisionDialog';

function mergeDecisions(server: CompetencyAwardDecision[], local: CompetencyAwardDecision[]) {
  const map = new Map(server.map((d) => [d.id, d]));
  for (const d of local) if (!map.has(d.id)) map.set(d.id, d);
  return [...map.values()];
}

export default function CompetencyAwardsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const online = useCompetencyOnline();
  const [params] = useSearchParams();
  const [studentInput, setStudentInput] = useState(params.get('studentId') ?? '');
  const [programInput, setProgramInput] = useState(params.get('programId') ?? '');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sessionDecisions, setSessionDecisions] = useState<CompetencyAwardDecision[]>([]);

  const studentId = UUID_RE.test(studentInput.trim()) ? studentInput.trim() : '';
  const programId = UUID_RE.test(programInput.trim()) ? programInput.trim() : '';
  const scope = { organizationId, studentId, programId };
  const eligibility = useCompetencyAwardEligibility(scope);
  const history = useCompetencyAwardDecisions(scope);

  const decisions = useMemo(
    () =>
      mergeDecisions(history.data?.data ?? [], sessionDecisions).filter(
        (d) => d.student_id === studentId && d.program_id === programId,
      ),
    [history.data, sessionDecisions, studentId, programId],
  );
  const historyKnown = history.isSuccess;
  const evaluated = eligibility.data && eligibility.data.result !== 'no_rule' ? eligibility.data : null;
  const eligibilityDenied = eligibility.isError && describeCompetencyRefusal(eligibility.error).kind === 'denied';

  const reload = () => {
    void eligibility.refetch();
    void history.refetch();
  };

  if (!organizationId) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Competency Awards" description="Award eligibility and decisions" />
        <Alert severity="warning">No school is selected for this account.</Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Competency Awards"
        description="Eligibility under the programme's award rule, and decisions recorded by the award authority"
      />
      {!online && <Alert severity="warning">{COMPETENCY_OFFLINE_COPY}</Alert>}
      <Card variant="outlined">
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Learner ID"
              value={studentInput}
              onChange={(e) => setStudentInput(e.target.value)}
              error={studentInput !== '' && !studentId}
              helperText={studentInput !== '' && !studentId ? 'Enter the learner identifier shown on the record.' : ' '}
              sx={{ flex: 1 }}
            />
            <TextField
              label="Programme ID"
              value={programInput}
              onChange={(e) => setProgramInput(e.target.value)}
              error={programInput !== '' && !programId}
              helperText={programInput !== '' && !programId ? 'Enter the programme identifier.' : ' '}
              sx={{ flex: 1 }}
            />
          </Stack>
        </CardContent>
      </Card>

      {!studentId || !programId ? (
        <Alert severity="info">Enter a learner and a programme to see award eligibility.</Alert>
      ) : (
        <>
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={2}>
                <AwardEligibilityPanel
                  isPending={eligibility.isPending}
                  error={eligibility.error}
                  eligibility={eligibility.data}
                  onRetry={() => void eligibility.refetch()}
                />
                {eligibility.isSuccess && (
                  <Box>
                    <Button
                      variant="contained"
                      onClick={() => setDialogOpen(true)}
                      disabled={!online || !evaluated}
                      sx={{ minHeight: 48 }}
                    >
                      Record decision
                    </Button>
                  </Box>
                )}
              </Stack>
            </CardContent>
          </Card>
          {!eligibilityDenied && (
            <Card variant="outlined">
              <CardContent>
                <AwardDecisionHistory
                  decisions={decisions}
                  isPending={history.isPending && history.fetchStatus !== 'idle'}
                  partial={history.isError}
                />
              </CardContent>
            </Card>
          )}
        </>
      )}

      {evaluated && dialogOpen && (
        <RecordAwardDecisionDialog
          open
          onClose={() => setDialogOpen(false)}
          organizationId={organizationId}
          studentId={studentId}
          programId={programId}
          eligibility={evaluated}
          baseDecisionId={latestDecisionId(decisions)}
          historyKnown={historyKnown}
          onRecorded={(row) => setSessionDecisions((prev) => [...prev, row])}
          onReload={reload}
        />
      )}
    </Box>
  );
}
