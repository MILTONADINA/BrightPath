/**
 * BPA-RECRUITMENT (feature 32) portal API calls. Every call goes through the
 * NestJS backend (`backendApi`). Every mutation sends the same stable intent id
 * as the `Idempotency-Key` header and the body `intent_id`, so a retry after a
 * lost response resolves to the first outcome instead of creating a second one.
 * Compensation amounts travel as exact decimal strings with an ISO 4217 code.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export interface RecruitmentPage<T> {
  data: T[];
  has_more: boolean;
  next_after: string | null;
}

export interface RequisitionContent {
  purpose?: string;
  essential_criteria?: string[];
  location?: string;
  terms_ref?: string;
  compensation_min?: string;
  compensation_max?: string;
  currency?: string;
  reviewer_ids?: string[];
  conflict_declarations?: string[];
  outreach_channels?: string[];
}

export interface RequisitionListItem {
  id: string;
  organization_id: string;
  requisition_key: string;
  version_no: number;
  revision: number;
  status: 'draft' | 'published' | 'superseded' | 'closed';
  purpose: string | null;
  essential_criteria: string[];
  location: string | null;
  terms_ref: string | null;
  compensation_min: string | null;
  compensation_max: string | null;
  currency: string | null;
  reviewer_ids: string[];
  conflict_declarations: string[];
  outreach_channels: string[];
  missing: string[];
  checklist_complete: boolean;
  published_at: string | null;
}

export interface RequisitionChecklist {
  requisition_id: string;
  revision: number;
  status: string;
  missing: string[];
  complete: boolean;
}

export interface InboxItem {
  id: string;
  requisition_id: string;
  requisition_revision: number;
  requisition_revision_changed: boolean;
  version: number;
  status: 'submitted' | 'corrected' | 'withdrawn';
  full_name: string | null;
  duplicate_review_flag: boolean;
  submitted_at: string;
  withdrawn_at: string | null;
  completeness: {
    policy_version_no: number;
    required_fields: string[];
    missing: string[];
    complete: boolean;
  } | null;
}

export interface InboxPage extends RecruitmentPage<InboxItem> {
  requisition_id: string;
  requisition_revision: number;
}

export interface ReviewerPacket {
  application_id: string;
  status: string;
  version: number;
  requisition_id: string;
  requisition_revision: number;
  criteria_revision: number | null;
  duplicate_review_flag: boolean;
  fields: Record<string, unknown>;
  checks: Array<{ id: string; kind: string }>;
  excluded_check_count: number;
  evidence_digest: string;
}

export interface CheckItem {
  id: string;
  application_id: string;
  kind: 'reference' | 'background' | 'safeguarding';
  basis: 'consent' | 'legal_basis' | null;
  source_ref: string;
  verified_source: boolean;
  relevance_note: string;
  dispute_state: 'none' | 'open' | 'upheld' | 'resolved_allowed';
  audience: string;
  usable_for_decision: boolean;
  recorded_at: string;
}

export interface DecisionResult {
  id: string;
  application_id: string;
  outcome: 'proceed' | 'decline';
  reasons: string[];
  criteria_revision: number;
}

export interface AppealItem {
  id: string;
  decision_id: string;
  kind: 'appeal' | 'correction';
  statement: string;
  original_retained: boolean;
  original_outcome: string | null;
  recorded_at: string;
}

export interface OfferItem {
  id: string;
  requisition_id: string;
  application_id: string;
  version_no: number;
  supersedes_offer_id: string | null;
  compensation_min: string;
  compensation_max: string;
  currency: string;
  start_date: string;
  terms_ref: string;
  terms_digest: string;
  state: 'issued' | 'accepted' | 'rejected' | 'withdrawn';
  decided_at: string | null;
  issued_at: string;
}

export interface ConversionResult {
  offer_id: string;
  state: 'completed' | 'abandoned' | 'in_progress';
  employment_id: string | null;
  side_effects: { roleGrants: number; sessions: number; accounts: number; payees: number };
}

/** A fresh intent id. Callers keep it until the operation settles, then discard it. */
export function newRecruitmentIntent(): string {
  return crypto.randomUUID();
}

async function mutate<T>(
  method: 'post' | 'patch',
  path: string,
  intentId: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const config = { headers: { 'Idempotency-Key': intentId } };
  const payload = { ...body, intent_id: intentId };
  const response = method === 'post'
    ? await backendApi.post<T>(path, payload, config)
    : await backendApi.patch<T>(path, payload, config);
  return response.data;
}

async function read<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const response = await backendApi.get<T>(path, params ? { params } : undefined);
  return response.data;
}

const R = '/recruitment';

// US-32.1 requisitions
export const listRequisitions = (params: { status?: string; after?: string; limit?: number } = {}) =>
  read<RecruitmentPage<RequisitionListItem>>(`${R}/requisitions`, params);
export const getRequisitionChecklist = (id: string) =>
  read<RequisitionChecklist>(`${R}/requisitions/${id}/checklist`);
export const createRequisition = (organizationId: string, content: RequisitionContent, intentId: string) =>
  mutate<RequisitionListItem>('post', `${R}/requisitions`, intentId, { ...content, organization_id: organizationId });
export const editRequisition = (id: string, content: RequisitionContent, expectedRevision: number, intentId: string) =>
  mutate<RequisitionListItem>('patch', `${R}/requisitions/${id}`, intentId, { ...content, expected_revision: expectedRevision });
export const publishRequisition = (id: string, reviewedRevision: number, intentId: string) =>
  mutate<RequisitionListItem>('post', `${R}/requisitions/${id}/publish`, intentId, { reviewed_revision: reviewedRevision });

export interface PolicyVersion {
  id: string;
  organization_id: string;
  version_no: number;
  policy_reference: string;
  status: 'draft' | 'published';
  required_application_fields: string[];
  approved_at: string | null;
}

export interface StaffCandidatePage {
  data: Array<{ id: string; name: string }>;
  next_after: string | null;
}

// FR-007 school policy versions
export const listPolicies = (params: { organization_id: string; after?: string; limit?: number }) =>
  read<{ data: PolicyVersion[]; meta: { hasMore: boolean; nextCursor: string | null } }>(`${R}/policies`, params);
export const createPolicyDraft = (
  input: { organization_id: string; policy_reference: string; required_application_fields: string[] },
  intentId: string,
) => mutate<PolicyVersion>('post', `${R}/policies`, intentId, { ...input });
export const publishPolicy = (id: string, intentId: string) =>
  mutate<PolicyVersion>('post', `${R}/policies/${id}/publish`, intentId);

// Reviewers and declared conflicts are picked from the school's staff.
export const listStaffCandidates = (params: { organization_id: string; after?: string; limit?: number }) =>
  read<StaffCandidatePage>(`${R}/staff-candidates`, params);

// An application received by staff for a person.
export const submitApplication = (requisitionId: string, fields: Record<string, string>, intentId: string) =>
  mutate<{ id: string }>('post', `${R}/requisitions/${requisitionId}/applications`, intentId, { fields });

// US-32.2 inbox and reviewer packet
export const listApplicationInbox = (requisitionId: string, params: { after?: string; limit?: number; status?: string } = {}) =>
  read<InboxPage>(`${R}/requisitions/${requisitionId}/applications`, params);
export const getReviewerPacket = (applicationId: string) =>
  read<ReviewerPacket>(`${R}/applications/${applicationId}/packet`);

// US-32.3 interviews, accommodations and checks
export const recordAssessment = (
  applicationId: string,
  input: { criterion_version: number; scores: Record<string, number>; notes?: string },
  intentId: string,
) => mutate<Record<string, unknown>>('post', `${R}/applications/${applicationId}/assessments`, intentId, { ...input });
export const recordAccommodation = (applicationId: string, note: string, intentId: string) =>
  mutate<Record<string, unknown>>('post', `${R}/applications/${applicationId}/accommodations`, intentId, { note });
export const listChecks = (applicationId: string, params: { after?: string; limit?: number } = {}) =>
  read<RecruitmentPage<CheckItem>>(`${R}/applications/${applicationId}/checks`, params);
export const disputeCheck = (applicationId: string, checkId: string, intentId: string) =>
  mutate<CheckItem>('post', `${R}/applications/${applicationId}/checks/${checkId}/disputes`, intentId);

// US-32.4 decisions and appeals
export const recordDecision = (
  applicationId: string,
  input: {
    application_version: number;
    criteria_revision: number;
    evidence_digest: string;
    outcome: 'proceed' | 'decline';
    reasons: string[];
  },
  intentId: string,
) => mutate<DecisionResult>('post', `${R}/applications/${applicationId}/decisions`, intentId, { ...input });
export const listAppeals = (decisionId: string, params: { after?: string; limit?: number } = {}) =>
  read<RecruitmentPage<AppealItem>>(`${R}/decisions/${decisionId}/appeals`, params);

/** A delivered delivery of one offer: the stored record an acceptance cites. */
export type AcceptanceEvidenceItem = Record<'id' | 'channel' | 'state' | 'receipt_id' | 'recorded_at', string>;
export type DecisionRecord = Omit<DecisionResult, 'reasons'> & { recorded_at: string };

export const listDecisions = (applicationId: string, params: { after?: string; limit?: number } = {}) =>
  read<RecruitmentPage<DecisionRecord>>(`${R}/applications/${applicationId}/decisions`, params);
export const listAcceptanceEvidence = (offerId: string, params: { after?: string; limit?: number } = {}) =>
  read<RecruitmentPage<AcceptanceEvidenceItem>>(`${R}/offers/${offerId}/acceptance-evidence`, params);

// US-32.5 offers
export const listOffers = (params: { application_id?: string; state?: string; after?: string; limit?: number } = {}) =>
  read<RecruitmentPage<OfferItem>>(`${R}/offers`, params);
export const issueOffer = (
  input: {
    requisition_id: string;
    application_id: string;
    compensation_min: string;
    compensation_max: string;
    currency: string;
    start_date: string;
    terms_ref: string;
  },
  intentId: string,
) => mutate<OfferItem>('post', `${R}/offers`, intentId, { ...input });
export const acceptOffer = (offerId: string, input: { terms_digest: string; acceptance_evidence_ref: string }, intentId: string) =>
  mutate<OfferItem>('post', `${R}/offers/${offerId}/accept`, intentId, { ...input });
export const rejectOffer = (offerId: string, intentId: string) =>
  mutate<OfferItem>('post', `${R}/offers/${offerId}/reject`, intentId);
export const withdrawOffer = (offerId: string, intentId: string) =>
  mutate<OfferItem>('post', `${R}/offers/${offerId}/withdraw`, intentId);

// US-32.6 conversion
export const completeConversion = (offerId: string, intentId: string) =>
  mutate<ConversionResult>('post', `${R}/offers/${offerId}/conversion`, intentId);
export const abandonConversion = (offerId: string, intentId: string) =>
  mutate<ConversionResult>('post', `${R}/offers/${offerId}/conversion/abandon`, intentId);
