import { Box, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import type { FirstRunPort, FirstRunScope, FirstRunStats } from './first-run-port';
import { firstRunPort } from './first-run-port';
import { useFirstRunRead } from './use-first-run-read';
import { FirstRunAction, FirstRunReadStatus } from './FirstRunStates';
import type { CanOpenFirstRun, FirstRunActionId } from './first-run-actions';

const METRICS: Array<{ field: keyof FirstRunStats; label: string; empty: string; action: FirstRunActionId }> = [
  { field: 'totalStudents', label: 'Learners', empty: 'No learners recorded yet.', action: 'learners' },
  { field: 'totalStaff', label: 'Staff', empty: 'No staff records yet.', action: 'staff' },
  { field: 'totalClasses', label: 'Active classes', empty: 'No active classes yet.', action: 'academics' },
  { field: 'pendingInvites', label: 'Pending invitations', empty: 'No pending invitations.', action: 'staff' },
];
const STEPS: Array<{ id: string; title: string; action: FirstRunActionId; next: string }> = [
  { id: 'org_basics', title: 'School details', action: 'school', next: 'Review your school details.' },
  { id: 'academic_structure', title: 'Academic structure', action: 'academics', next: 'Create your school’s academic structure; no calendar or curriculum has been assumed.' },
  { id: 'roles', title: 'First staff invitation', action: 'staff', next: 'Invite another person with the access they need. An invitation is not proof of delivery or acceptance.' },
  { id: 'import', title: 'First learners', action: 'learners', next: 'Add learners through the authorized onboarding workflow; imports are not required.' },
];

export function FirstRunDashboard({ scope, canOpen, port = firstRunPort }: {
  scope: FirstRunScope; canOpen: CanOpenFirstRun; port?: FirstRunPort;
}) {
  const stats = useFirstRunRead(scope, port.readStats);
  const progress = useFirstRunRead(scope, port.readProgress);
  const approval = useFirstRunRead(scope, port.readApproval);
  const requirement = approval.state.status === 'ready' ? approval.state.data : null;
  const needsAnotherPerson = requirement?.status === 'required' &&
    (!requirement.approverId || requirement.approverId === requirement.subjectId ||
      requirement.approverId === scope.personId);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography component="h1" variant="h4">Your school dashboard</Typography>
        <Typography>Start with the steps that are useful to your school. Setup never blocks other authorized work.</Typography>
        <Typography color="text.secondary">Figures are server-confirmed for your current school access, not examples. Refresh to verify changes.</Typography>
      </Box>
      <Box component="section" aria-label="School records">
        <FirstRunReadStatus state={stats.state} label="school records" retry={stats.retry} />
        {stats.state.status === 'ready' && <Stack spacing={2}>
          <ButtonRefresh label="Refresh school records" onClick={stats.retry} />
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            {METRICS.map((metric) => <Card key={metric.field} variant="outlined">
              <CardContent>
                <Typography component="h2" variant="h6">{metric.label}</Typography>
                <Typography>{stats.state.status === 'ready' && (stats.state.data[metric.field] === 0
                  ? metric.empty : `Recorded: ${stats.state.data[metric.field]}`)}</Typography>
                <FirstRunAction action={metric.action} canOpen={canOpen} />
              </CardContent>
            </Card>)}
          </Box>
        </Stack>}
      </Box>
      <Box component="section" aria-labelledby="school-setup-heading">
        <Typography id="school-setup-heading" component="h2" variant="h5">School setup checklist</Typography>
        <Typography>Saved checklist progress is not proof that a policy is published, an invitation accepted, or a learner enrolled.</Typography>
        <FirstRunReadStatus state={progress.state} label="setup progress" retry={progress.retry} />
        {progress.state.status === 'ready' && <ButtonRefresh label="Refresh setup progress" onClick={progress.retry} />}
        <Stack component="ol" spacing={2} sx={{ pl: 3 }}>
          {STEPS.map((step) => <Box component="li" key={step.id}>
            <Typography component="h3" variant="h6">{step.title}</Typography>
            <Typography>{progress.state.status !== 'ready' ? 'Saved progress is not verified.'
              : progress.state.data.includes(step.id) ? 'Saved progress: recorded complete. Review current records before relying on it.'
                : 'No completion recorded yet.'}</Typography>
            <Typography>{step.next}</Typography>
            <FirstRunAction action={step.action} canOpen={canOpen} />
          </Box>)}
          <Box component="li">
            <Typography component="h3" variant="h6">Name approvers where needed</Typography>
            <Typography>Only the school names its approvers. Nobody approves their own work. A dependent step stays unavailable until its school policy and approver are in place; other work can continue.</Typography>
            <FirstRunReadStatus state={approval.state} label="approver requirements" retry={approval.retry} />
            {needsAnotherPerson && <Box role="status">
              <Typography>Invite another person and name an approver for this policy before continuing this approval step.</Typography>
              <FirstRunAction action="approvers" canOpen={canOpen} />
            </Box>}
            {requirement?.status === 'not-required' && <Typography>No approval is required for this setup step.</Typography>}
            {requirement?.status === 'required' && !needsAnotherPerson &&
              <Typography>A different named approver is recorded. This checklist does not approve or publish any work.</Typography>}
          </Box>
        </Stack>
      </Box>
    </Stack>
  );
}

// Keep refresh as a native keyboard-operable MUI button, without progress toggles.
function ButtonRefresh({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button onClick={onClick}>{label}</Button>;
}
