/**
 * Approve or reject one eligible grade version under separation of duties
 * (FR-008, FR-014, US-01.8). The preparer, including through another held
 * role, sees the controls disabled with the reason; if the server refuses,
 * its code is shown. Approval never publishes.
 */
import { useRef, useState } from 'react';
import { ACADEMIC_REASON_MAX as REASON_MAX } from '@/lib/api/academic-publication/grade-publication';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import {
  decideGradeVersion,
  toGradeReviewError,
  type ApprovalDecision,
  type GradeReviewError,
  type GradeReviewQueueItem,
} from '@/lib/api/academic-publication/grade-reviews';
import { ReviewConflictDeclaration, type ConflictAnswer } from './ReviewConflictDeclaration';
import { ReviewErrorView } from './ReviewErrorView';
import { priorDecision, separationOfDuties } from './review-eligibility';

interface ApprovalDecisionFormProps {
  item: GradeReviewQueueItem;
  onRecorded: () => void;
}

export function ApprovalDecisionForm({ item, onRecorded }: ApprovalDecisionFormProps) {
  const versionId = item.version.id;
  const sending = useRef(false);
  const [conflict, setConflict] = useState<ConflictAnswer>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<ApprovalDecision | null>(null);
  const [error, setError] = useState<GradeReviewError | null>(null);
  const duties = separationOfDuties(item, 'APPROVAL');
  const draft = { conflict, reason };
  const markSaved = useUnsavedDraft(draft, busy !== null);

  const reasonOk = reason.trim().length > 0 && reason.length <= REASON_MAX;
  const enabled = !busy && !duties.blocked && conflict === 'NONE' && reasonOk;

  const decide = async (decision: ApprovalDecision) => {
    if (!enabled || sending.current) return;
    sending.current = true;
    setBusy(decision);
    setError(null);
    try {
      await decideGradeVersion(versionId, {
        decision,
        reason,
        conflict_declared: false,
      });
      markSaved(draft);
      onRecorded();
    } catch (e: unknown) {
      setError(toGradeReviewError(e));
    } finally {
      sending.current = false;
      setBusy(null);
    }
  };

  return (
    <Box
      role="group"
      aria-label={`Approval decision for grade version ${item.version.version}`}
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      {duties.blocked && (
        <Box component="p" role="note" id={`approval-blocked-${versionId}`} sx={{ m: 0, color: 'error.main' }} data-testid="approval-blocked-reason">
          {duties.reason}
        </Box>
      )}
      <ReviewConflictDeclaration
        name={`approval-conflict-${versionId}`}
        value={conflict}
        onChange={setConflict}
        disabled={duties.blocked || busy !== null}
      />
      <TextField
        label="Reason (required, staff only)"
        required
        multiline
        minRows={2}
        value={reason}
        slotProps={{ htmlInput: { maxLength: REASON_MAX } }}
        onChange={(e) => setReason(e.target.value.slice(0, REASON_MAX))}
        disabled={duties.blocked || busy !== null}
        error={reason.length > REASON_MAX}
        helperText={`Recorded with your name as approver. ${reason.length}/${REASON_MAX}`}
      />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button
          variant="contained"
          color="success"
          disabled={!enabled}
          aria-describedby={duties.blocked ? `approval-blocked-${versionId}` : undefined}
          onClick={() => { void decide('APPROVE'); /* void: errors are captured into state */ }}
        >
          {busy === 'APPROVE' ? 'Approving…' : 'Approve (does not publish)'}
        </Button>
        <Button
          variant="outlined"
          color="error"
          disabled={!enabled}
          onClick={() => { void decide('REJECT'); /* void: errors are captured into state */ }}
        >
          {busy === 'REJECT' ? 'Rejecting…' : 'Reject'}
        </Button>
      </Box>
      {error && (
        <ReviewErrorView
          error={error}
          original={priorDecision(item, 'APPROVAL')}
          onReload={onRecorded}
        />
      )}
    </Box>
  );
}
