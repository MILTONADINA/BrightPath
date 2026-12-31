/** The committed register of one configured session (feature 31 FR-010). */
import { backendApi } from './backendApi';
import type { RosterStatus } from './attendance-configured';

export interface CommittedRegisterMark {
  learner_id: string;
  current_status: RosterStatus;
  version_no: number;
}

interface CommittedRegisterPage {
  commit_id: string;
  marks: {
    data: CommittedRegisterMark[];
    meta: { hasMore: boolean; nextCursor: string | null };
  };
}

/** Upper bound on pages read for one register (100 learners per page). */
const MAX_REGISTER_PAGES = 50;

/** Every mark of the register; a partial register is refused, never shown. */
export async function getCommittedRegister(
  sessionId: string
): Promise<{ commit_id: string; marks: CommittedRegisterMark[] }> {
  const marks: CommittedRegisterMark[] = [];
  let after: string | undefined;
  for (let page = 0; page < MAX_REGISTER_PAGES; page += 1) {
    const { data } = await backendApi.get<CommittedRegisterPage>(
      `/attendance/configured-sessions/${encodeURIComponent(sessionId)}/commit`,
      { params: { limit: 100, ...(after ? { after } : {}) } }
    );
    marks.push(...data.marks.data);
    if (!data.marks.meta.hasMore) {
      return { commit_id: data.commit_id, marks };
    }
    // More marks exist but no cursor reaches them: that is a partial register.
    if (!data.marks.meta.nextCursor) {
      throw new Error('The register could not be read completely');
    }
    after = data.marks.meta.nextCursor;
  }
  throw new Error('The register is larger than this page can load safely');
}
