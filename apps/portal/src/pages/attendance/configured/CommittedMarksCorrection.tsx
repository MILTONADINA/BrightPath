/**
 * List A BP-ATTENDANCE-CORRECT-001 on the configured marking screen: once a
 * session is committed, each committed mark is listed read-only with
 * "Correct with reason" (AttendanceCommittedMarks -> POST
 * /attendance/commits/:id/corrections). The committed mark is version 1 of
 * the commit the server just returned; a correction appends version n+1 and
 * the row follows the server's CorrectionView.
 *
 * Only the facts the server returned are used: the commit id comes from the
 * commit response and the marks are the ones that commit carried. No backend
 * read returns a commit id or mark version for an already committed session,
 * so after a reload this list is not offered (the server would refuse a guessed
 * base version as a conflict anyway).
 */
import { useCallback, useMemo } from 'react';
import type { CorrectionHttp } from '@/components/corrections';
import type { ConfiguredCommit, RosterStatus } from '@/lib/api/attendance-configured';
import { AttendanceCommittedMarks } from '../correction/AttendanceCommittedMarks';
import { committedMarkRows, type CommittedMarkRow } from './committed-mark-rows';

export interface CommittedMarksCorrectionProps {
  commit: Pick<ConfiguredCommit, 'commit_id'>;
  learners: readonly string[];
  marks: Readonly<Record<string, RosterStatus>>;
  learnerLabel?: (learnerId: string, index: number) => string;
  /** Injectable transport (tests); defaults to backendApi. */
  http?: CorrectionHttp;
}

export function CommittedMarksCorrection(props: CommittedMarksCorrectionProps) {
  const { commit, learners, marks, learnerLabel } = props;
  const rows = useMemo(() => committedMarkRows(commit, learners, marks), [commit, learners, marks]);
  const labelOf = useCallback(
    (row: unknown) => {
      const learnerId = (row as CommittedMarkRow).learner_id;
      const index = learners.indexOf(learnerId);
      return learnerLabel ? learnerLabel(learnerId, index) : `Learner ${index + 1} (${learnerId.slice(0, 8)})`;
    },
    [learners, learnerLabel],
  );
  return <AttendanceCommittedMarks rows={rows} learnerLabelOf={labelOf} http={props.http} />;
}
