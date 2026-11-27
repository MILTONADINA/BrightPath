/** Wire types of the counseling case API; mirror backend/src/counseling/dto. */

export interface CounselingPage<T> {
  items: T[];
  next_cursor: string | null;
}

export interface ReferralStatus {
  id: string;
  status: string;
  status_at: string;
}

export interface CreateReferralInput {
  learner_id: string;
  category_code: string;
  reason_short?: string;
}

export interface CaseSummary {
  id: string;
  referral_id: string;
  state: string;
}

export interface CaseNoteVersion {
  id: string;
  version: number;
  prev_version_id: string | null;
  author_principal_id: string;
  body: string;
  created_at: string;
}

export interface SupportPlan {
  case_id: string;
  version: number;
  goals: string[];
}

export interface SupportActionShare {
  id: string;
  recipient_principal_id: string;
  state: string;
}

export interface SafetyActionRecord {
  id: string;
  action_code: string;
  recipient_principal_id: string;
  state: string;
}

export interface DisclosureRequestInput {
  reason: string;
  recipient: string;
  lawful_basis_code: string;
  fields: string[];
  recipient_principal_id?: string;
  urgency?: 'EMERGENCY' | 'ROUTINE';
}

export interface DisclosureRequestResult {
  id: string;
  state: string;
}

export interface DisclosureDecisionResult {
  id: string;
  state: string;
  decided_at: string | null;
}

export interface ReceivedDisclosure {
  id: string;
  reason: string;
  recipient: string;
  lawful_basis_code: string;
  fields: string[];
  decided_at: string;
}

export interface SafeguardingHold {
  id: string;
  purpose: string;
  retention_authority_ref: string;
  legal_hold: boolean;
  state: string;
  placed_at: string;
  released_at: string | null;
}
