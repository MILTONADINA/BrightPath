/**
 * Feature 41 FR-008: committed marks of one attendance register, read-only,
 * each with its "Correct with reason" action. There is no toggle, edit or
 * undo of a committed mark here; the action appends a new version.
 *
 * Only rows that carry the correction facts (commit_id, learner_id,
 * version_no, status) are listed; when none do, nothing renders, so no
 * correction affordance appears for a record the route cannot address.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import type { CorrectionHttp } from '@/components/corrections';
import { AttendanceMarkCorrection } from './AttendanceMarkCorrection';
import {
  ATTENDANCE_STATUS_LABEL,
  correctableMarkFrom,
  type CorrectableAttendanceMark,
} from './attendanceCorrectionPayload';

export interface AttendanceCommittedMarksProps {
  /** Wire rows of the register (shape owned by the read endpoint). */
  rows: readonly unknown[];
  /** Learner display name for a row, when the screen has one. */
  learnerLabelOf?: (row: unknown) => string | undefined;
  /** What the screen shows under one learner's mark, such as its history. */
  detailOf?: (learnerId: string) => ReactNode;
  /** A correction was saved: the screen may read the register again. */
  onCorrected?: () => void;
  operationId?: string | null;
  http?: CorrectionHttp;
  /** Level of the list's heading where it sits inside another section. */
  headingLevel?: 'h2' | 'h4';
}

function correctableMarks(
  rows: readonly unknown[],
  learnerLabelOf?: (row: unknown) => string | undefined,
): CorrectableAttendanceMark[] {
  return rows
    .map((row) => correctableMarkFrom(row, learnerLabelOf?.(row)))
    .filter((m): m is CorrectableAttendanceMark => m !== null);
}

export function AttendanceCommittedMarks(props: AttendanceCommittedMarksProps) {
  const { rows, learnerLabelOf } = props;
  const marks = useMemo(() => correctableMarks(rows, learnerLabelOf), [rows, learnerLabelOf]);
  if (marks.length === 0) return null;

  return (
    <Box component="section" aria-labelledby="attendance-committed-marks-heading">
      <Typography id="attendance-committed-marks-heading" component={props.headingLevel ?? 'h2'} variant="h6" sx={{ mb: 1 }}>
        Committed marks
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        A saved mark is not changed or removed. To fix one, correct it with a reason; the earlier version stays in the history.
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
        {marks.map((mark) => (
          <CommittedMarkRow
            key={`${mark.commitId}:${mark.learnerId}`}
            mark={mark}
            operationId={props.operationId}
            http={props.http}
            detail={props.detailOf?.(mark.learnerId)}
            onCorrected={props.onCorrected}
          />
        ))}
      </Box>
    </Box>
  );
}

/** One committed mark; its shown version follows the server after a correction. */
function CommittedMarkRow(props: {
  mark: CorrectableAttendanceMark;
  operationId?: string | null;
  http?: CorrectionHttp;
  detail?: ReactNode;
  onCorrected?: () => void;
}) {
  const [saved, setSaved] = useState(props.mark);
  // Whichever is later: what a newer read of the register says, or what this row just saved.
  const shown = props.mark.versionNo >= saved.versionNo ? props.mark : saved;
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        py: 1,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Box>
        <Typography variant="body1">{shown.learnerLabel ?? 'Learner on this register'}</Typography>
        <Typography variant="body2" color="text.secondary" data-testid="committed-mark-version">
          {`${ATTENDANCE_STATUS_LABEL[shown.status]}, version ${shown.versionNo}`}
        </Typography>
        {props.detail}
      </Box>
      <AttendanceMarkCorrection
        mark={props.mark}
        operationId={props.operationId}
        http={props.http}
        onCorrected={(next) => {
          setSaved(next);
          props.onCorrected?.();
        }}
      />
    </Box>
  );
}
