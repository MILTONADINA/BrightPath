import { API_OPERATIONS } from '@brightpath/shared/api';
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

/** The published read; the client's base URL already carries the `/api/v1` prefix. */
const COMMITTED_READ_PATH = API_OPERATIONS.AttendanceCommitReadController_committed.path
  .replace(/^\/api\/v1/, '');

export async function getCommittedRegister(
  sessionId: string,
  params: { after?: string; limit?: number; include_history?: boolean } = {},
): Promise<CommittedRegisterView> {
  const { data } = await backendApi.get<CommittedRegisterView>(
    COMMITTED_READ_PATH.replace('{id}', encodeURIComponent(sessionId)),
    { params: { ...params, limit: Math.min(params.limit ?? 50, 100) } },
  );
  return data;
}
