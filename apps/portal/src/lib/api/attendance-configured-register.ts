import { backendApi } from './backendApi';
import type { ConfiguredCommit, CursorPage, PolicyStatus } from './attendance-configured';

export interface CommittedMarkVersion {
  learner_id: string;
  committed_status: PolicyStatus;
  current_status: PolicyStatus;
  version_no: number;
  versions?: { version_no: number; status: PolicyStatus; recorded_at: string }[];
}
export interface CommittedRegisterView extends ConfiguredCommit {
  /** Who committed, when the backend publishes it; a person id is never a name. */
  committed_by?: { person_id: string; display_name: string | null };
  marks: CursorPage<CommittedMarkVersion> & { paging_mode: 'LIVE_KEYSET' };
}

/** AttendanceCommitReadController_committed; the path is literal so the release-call scan resolves it. */
export async function getCommittedRegister(
  sessionId: string,
  params: { after?: string; limit?: number; include_history?: boolean } = {},
): Promise<CommittedRegisterView> {
  const { data } = await backendApi.get<CommittedRegisterView>(
    `/attendance/configured-sessions/${encodeURIComponent(sessionId)}/commit`,
    { params: { ...params, limit: Math.min(params.limit ?? 50, 100) } },
  );
  return data;
}

export interface CommittedSessionItem {
  session_id: string;
  cohort_id: string;
  class_name: string | null;
  session_date: string;
  configured_session_id: string;
}

/** AttendanceCommitListController_list (feature 31 FR-044): one keyset page, newest first. */
export async function listCommittedSessions(after?: string): Promise<CursorPage<CommittedSessionItem>> {
  const { data } = await backendApi.get<CursorPage<CommittedSessionItem>>('/attendance/commits', {
    params: { limit: 25, after },
  });
  return data;
}
