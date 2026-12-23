import type { ConfiguredCommit, CursorPage, PolicyStatus } from './attendance-configured';

export interface CommittedMarkVersion {
  learner_id: string;
  committed_status: PolicyStatus;
  current_status: PolicyStatus;
  version_no: number;
  versions?: { version_no: number; status: PolicyStatus; recorded_at: string }[];
}
export interface CommittedRegisterView extends ConfiguredCommit {
  marks: CursorPage<CommittedMarkVersion> & { paging_mode: 'LIVE_KEYSET' };
}

export async function getCommittedRegister(
  _sessionId: string,
  _params: { after?: string; limit?: number; include_history?: boolean } = {},
): Promise<CommittedRegisterView> {
  return Promise.reject(new Error('not implemented'));
}
