/**
 * Commit controls and outcomes for one configured session (FR-006, FR-007).
 * Commit is disabled until every learner is marked. A roster or policy conflict
 * shows both versions and a Reload that keeps the local intent and marks; an
 * unconfirmed (lost) response is retried with the same intent; success shows
 * the server-issued effect_id.
 *
 * PREFLIGHT G5.2 (UX "Committed requires authoritative receipt"; profile
 * section 4 recovery point): nothing reads as saved before the server's 2xx
 * receipt. While the commit is in flight the panel says it is not saved yet,
 * and while marks are uncommitted it says they live only on this page, so a
 * lost tab, reload or device loses them.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { ConfiguredMarkingState } from './useConfiguredMarking';
import { isCompletelyMarked } from './useConfiguredMarking';

interface CommitPanelProps {
  state: ConfiguredMarkingState;
  onCommit: () => void;
  onReload: () => void;
}

function rosterDriftNote(details: Record<string, unknown>): string {
  const added = Number(details.added_count ?? 0);
  const removed = Number(details.removed_count ?? 0);
  if (!added && !removed) return '';
  return ` Since you loaded the roster, ${added} learner(s) joined and ${removed} left this class; reload and review before committing.`;
}

function conflictVersions(details: Record<string, unknown> | null): string | null {
  if (!details) return null;
  if ('current_roster_version' in details) {
    return `Your marks were taken against roster version ${String(details.base_roster_version)}; the current version is ${String(details.current_roster_version)}.${rosterDriftNote(details)}`;
  }
  if ('current_policy_version_id' in details) {
    return 'The attendance policy changed after this session was opened.';
  }
  return null;
}

export function CommitPanel({ state, onCommit, onReload }: CommitPanelProps) {
  const { phase, learners, marks, committed, refusal, errorMessage } = state;
  const markedCount = learners.filter((id) => marks[id] && marks[id] !== 'UNMARKED').length;
  const complete = isCompletelyMarked(learners, marks);
  const canCommit = ['ready', 'conflict', 'indeterminate'].includes(phase);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
      {phase === 'committed' && committed && (
        <Alert severity="success" data-testid="commit-success">
          Attendance committed. Effect id: <strong>{committed.effect_id}</strong>
        </Alert>
      )}
      {phase === 'conflict' && (
        <Alert
          severity="warning"
          data-testid="commit-conflict"
          action={
            <Button color="inherit" size="small" onClick={onReload}>
              Reload
            </Button>
          }
        >
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {refusal?.code === 'ATTENDANCE_POLICY_CONFLICT' ? 'Policy conflict' : 'Roster conflict'}
          </Typography>
          <Typography variant="body2">
            {conflictVersions(refusal?.details ?? null) ?? errorMessage}
          </Typography>
          <Typography variant="body2">
            Nothing was saved. Reload keeps your marks and this attempt; review every learner before committing again.
          </Typography>
        </Alert>
      )}
      {phase === 'committing' && (
        <Alert severity="info" data-testid="commit-pending">
          Sending attendance. Not saved until the server confirms it.
        </Alert>
      )}
      {phase === 'indeterminate' && (
        <Alert severity="info" data-testid="commit-indeterminate">
          Not confirmed yet. Retrying sends the same attempt, so it cannot be recorded twice.
        </Alert>
      )}
      {phase === 'closed' && (
        <Alert severity="info" data-testid="commit-closed">
          This session is already committed. Use a correction to change it.
        </Alert>
      )}
      {phase === 'error' && errorMessage && <Alert severity="error">{errorMessage}</Alert>}
      {canCommit && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Typography data-testid="marked-count">
            {markedCount} of {learners.length} learners marked
          </Typography>
          <Button variant="contained" disabled={!complete} onClick={onCommit}>
            {phase === 'indeterminate' ? 'Retry commit' : 'Commit attendance'}
          </Button>
          {!complete && (
            <Typography variant="body2" color="text.secondary">
              Mark every learner before committing.
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary" data-testid="commit-unsaved-notice" sx={{ flexBasis: '100%' }}>
            Not saved yet: these marks are only on this page. Closing or reloading this tab, or losing this device, loses them.
          </Typography>
        </Box>
      )}
    </Box>
  );
}
