import { backendApi } from '@/lib/api/backendApi';

/** J097 governed school leave: /school-leave/*. The shared transport handles step-up. */
export interface LeaveKind {
  code: string;
  category: string;
  days_per_year: string;
  notice_days: number;
  half_days_allowed: boolean;
}
export interface LeavePolicy {
  published: { id: string; version: number; effective_from: string; kinds: LeaveKind[] } | null;
  draft: {
    id: string;
    revision: number;
    effective_from: string;
    kinds: LeaveKind[];
    drafted_by_you: boolean;
  } | null;
}
export interface LeaveRow {
  id: string;
  leave_type_code: string;
  start_date: string;
  end_date: string;
  days: string;
  state: string;
  version: number;
}
export interface MyLeave {
  policy_published: boolean;
  balances: Array<{
    leave_type_code: string;
    days_per_year: string;
    days_left: string;
    notice_days: number;
    half_days_allowed: boolean;
  }>;
  requests: LeaveRow[];
}
export interface PendingLeave extends LeaveRow {
  staff_name: string;
  reason: string | null;
  appeal_grounds: string | null;
}

const send = async (path: string, body: object, intentId: string): Promise<void> => {
  await backendApi.post(
    path,
    { intent_id: intentId, ...body },
    { headers: { 'Idempotency-Key': intentId } }
  );
};

export const readPolicy = async () =>
  (await backendApi.get<LeavePolicy>('/school-leave/policy')).data;
export const draftPolicy = (
  body: { effective_from: string; kinds: LeaveKind[] },
  intentId: string
) => send('/school-leave/policy/drafts', body, intentId);
export const publishPolicy = (body: { draft_id: string; revision: number }, intentId: string) =>
  send('/school-leave/policy/versions', body, intentId);
export const readMine = async () => (await backendApi.get<MyLeave>('/school-leave/mine')).data;
export const askLeave = (
  body: {
    leave_type_code: string;
    start_date: string;
    end_date: string;
    half_day: boolean;
    reason?: string;
  },
  intentId: string
) => send('/school-leave/requests', body, intentId);
export const cancelLeave = (id: string, expected_version: number, intentId: string) =>
  send(`/school-leave/requests/${id}/cancel`, { expected_version }, intentId);
export const appealLeave = (
  id: string,
  body: { expected_version: number; grounds: string },
  intentId: string
) => send(`/school-leave/requests/${id}/appeals`, body, intentId);
export const readPending = async (cursor: string | null) => {
  const { data } = await backendApi.get<{ items: PendingLeave[]; next_cursor: string | null }>(
    '/school-leave/decisions/pending',
    { params: cursor ? { cursor } : {} }
  );
  return { rows: data.items, next: data.next_cursor };
};
export const decideLeave = (
  id: string,
  body: { expected_version: number; outcome: string; approved_days?: string; reason: string },
  intentId: string
) => send(`/school-leave/requests/${id}/decisions`, body, intentId);
