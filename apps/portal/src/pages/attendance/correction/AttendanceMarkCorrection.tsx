/**
 * Feature 41 FR-008 / US-41.4: "Correct with reason" for one committed
 * attendance mark. The committed mark is never edited or undone: a
 * correction appends version n+1 with a mandatory reason, through the shared
 * CorrectWithReason pattern (Idempotency-Key + intent_id, code-only outcomes).
 *
 * Deny by default: renders nothing unless an operation id is bound AND the
 * caller's capability projection admits it (checked inside CorrectWithReason).
 */
import { useCallback, useEffect, useState } from 'react';
import { MenuItem, TextField } from '@mui/material';
import { CorrectWithReason, type CorrectionHttp, type CorrectionSubmitResult } from '@/components/corrections';
import {
  ATTENDANCE_CORRECTION_AGGREGATE,
  ATTENDANCE_CORRECTION_STATUSES,
  ATTENDANCE_MARK_CORRECTION_OPERATION_ID,
  ATTENDANCE_STATUS_LABEL,
  attendanceCorrectionPayload,
  attendancePriorVersion,
  isAttendanceCorrectionStatus,
  markAfterCorrection,
  type AttendanceCorrectionStatus,
  type CorrectableAttendanceMark,
} from './attendanceCorrectionPayload';

export interface AttendanceMarkCorrectionProps {
  mark: CorrectableAttendanceMark;
  /** Defaults to the (unbound, null) catalogue binding. */
  operationId?: string | null;
  /** Injectable transport (tests); defaults to backendApi. */
  http?: CorrectionHttp;
  /** The mark as the server now holds it, after a committed correction. */
  onCorrected?: (next: CorrectableAttendanceMark) => void;
}

export function AttendanceMarkCorrection(props: AttendanceMarkCorrectionProps) {
  const operationId = props.operationId === undefined ? ATTENDANCE_MARK_CORRECTION_OPERATION_ID : props.operationId;
  const [saved, setCurrent] = useState<CorrectableAttendanceMark>(props.mark);
  // A later read of the register can be ahead of what this dialog last saved.
  const current = props.mark.versionNo > saved.versionNo ? props.mark : saved;
  const [status, setStatus] = useState<AttendanceCorrectionStatus>(props.mark.status);
  useEffect(() => setStatus(current.status), [current.versionNo, current.status]);
  const { onCorrected } = props;

  const buildPayload = useCallback(() => attendanceCorrectionPayload(current, status), [current, status]);

  const handleCommitted = useCallback(
    (result: CorrectionSubmitResult) => {
      const next = markAfterCorrection(current, result.body);
      if (!next) return; // Unproven new version: keep the old base; the server refuses a stale one.
      setCurrent(next);
      setStatus(next.status);
      onCorrected?.(next);
    },
    [current, onCorrected],
  );

  if (!operationId) return null;

  return (
    <CorrectWithReason
      aggregatePath={ATTENDANCE_CORRECTION_AGGREGATE}
      recordId={current.commitId}
      correctionOperationId={operationId}
      recordLabel={`attendance mark for ${current.learnerLabel ?? 'this learner'}`}
      priorVersion={attendancePriorVersion(current)}
      buildPayload={buildPayload}
      onCommitted={handleCommitted}
      http={props.http}
    >
      <TextField
        select
        fullWidth
        label="Corrected status"
        value={status}
        onChange={(e) => {
          if (isAttendanceCorrectionStatus(e.target.value)) setStatus(e.target.value);
        }}
        slotProps={{ select: { MenuProps: { disablePortal: false } } }}
      >
        {ATTENDANCE_CORRECTION_STATUSES.map((s) => (
          <MenuItem key={s} value={s} sx={{ minHeight: 48 }}>
            {ATTENDANCE_STATUS_LABEL[s]}
          </MenuItem>
        ))}
      </TextField>
    </CorrectWithReason>
  );
}
