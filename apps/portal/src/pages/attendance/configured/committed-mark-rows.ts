/** Wire-shaped committed mark rows (version 1) of one configured commit, for BP-ATTENDANCE-CORRECT-001. */
import type { ConfiguredCommit, RosterStatus } from '@/lib/api/attendance-configured';

export interface CommittedMarkRow {
  commit_id: string;
  learner_id: string;
  version_no: 1;
  status: RosterStatus;
}

/** Wire-shaped rows of the marks one commit recorded (version 1 of each). */
export function committedMarkRows(
  commit: Pick<ConfiguredCommit, 'commit_id'>,
  learners: readonly string[],
  marks: Readonly<Record<string, RosterStatus>>,
): CommittedMarkRow[] {
  return learners
    .filter((learnerId) => marks[learnerId] && marks[learnerId] !== 'UNMARKED')
    .map((learnerId) => ({
      commit_id: commit.commit_id,
      learner_id: learnerId,
      version_no: 1 as const,
      status: marks[learnerId],
    }));
}
