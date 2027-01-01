import { backendApi } from '@/lib/api/backendApi';
import { identityCall, newIdentityIntentId } from '@/lib/api/identity/identity-api';

export const REASONS = {
  custody_dispute: 'Custody dispute',
  age_dispute: 'Age dispute',
  account_restriction: 'Account restriction',
  withdrawal: 'Withdrawal',
};
export type Reason = keyof typeof REASONS;
export type Action =
  'hold' | 'propose_end' | 'withdraw' | 'reject' | 'confirm_end' | 'lift' | 'release_pickup';

export interface SameContact {
  party_id: string;
  guardian: string;
}
export interface LinkItem {
  same_contact?: SameContact[];
  learner_id: string;
  party_type: string;
  party_id: string;
  learner: string;
  guardian: string;
}
export interface CaseItem {
  same_contact?: SameContact[];
  suspended_pickups?: { pickup_id: string; name: string }[];
  companions?: { case_id: string; version: number; guardian: string }[];
  case_id: string;
  version: number;
  state: string;
  learner: string;
  guardian: string;
  overdue: boolean;
  waiting: boolean;
  new_person_added?: boolean;
  reason?: Reason;
  evidence?: string;
  can_hold: boolean;
  can_propose: boolean;
  can_withdraw: boolean;
  can_reject: boolean;
  can_confirm: boolean;
  can_lift: boolean;
}
export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export const reviewPath = (school: string) =>
  `/identity/schools/${encodeURIComponent(school)}/guardian-reviews`;

export function readReviews<T>(school: string, params: Record<string, string | number>) {
  return identityCall((headers) =>
    backendApi.get<Page<T>>(reviewPath(school), { headers, params })
  );
}

export function decideReview(school: string, body: Record<string, unknown>) {
  const intent_id = newIdentityIntentId();
  return identityCall(
    (headers) =>
      backendApi.post<{ outcome: string }>(reviewPath(school), { ...body, intent_id }, { headers }),
    intent_id
  );
}
