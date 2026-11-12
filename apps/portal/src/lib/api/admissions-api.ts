/**
 * Admissions staff API (feature 04: US-04.2 to US-04.8). Every call goes to the
 * NestJS backend through `backendApi` (same-origin `/api` BFF); nothing touches
 * Supabase and no response is persisted on the device (online-only).
 *
 * Every mutation carries an `Idempotency-Key` header and a body `intent_id`: the
 * SAME stable value, generated once per user intent (`useAdmissionsIntent`) and
 * reused unchanged on retry, so a lost response never duplicates an effect.
 */
import { backendApi } from './backendApi';

export interface AdmissionsPageMeta {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}
export interface AdmissionsPage<T> {
  data: T[];
  meta: AdmissionsPageMeta;
}
/** Fields every admissions mutation body carries. */
export interface AdmissionsIntentScope {
  intent_id: string;
  organization_id: string;
}

export const ADMISSIONS_MAX_PAGE = 100;
export const ADMISSIONS_DEFAULT_PAGE = 25;

// --- Applications (read side, FR-003, FR-005) ------------------------------

export const ADMISSIONS_APPLICATION_STATES = [
  'DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'DECIDED', 'OFFERED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN',
] as const;
export type AdmissionsApplicationState = (typeof ADMISSIONS_APPLICATION_STATES)[number];

export interface AdmissionsApplicationQueueItem {
  id: string;
  organization_id: string;
  state: string;
  version: number;
  /** Closed display vocabulary; there is deliberately no ADMITTED or ENROLLED value. */
  display_state: string;
  /** Null when no review exists yet. */
  evidence_changed_since_review: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface AdmissionsOfferHistoryItem {
  id: string;
  offer_version: number;
  offer_state: string;
  terms_version: string;
  expires_at: string;
  local_deadline: string;
  superseded_at: string | null;
  expired_at: string | null;
  created_at: string;
}

export interface AdmissionsApplicationReadModel extends AdmissionsApplicationQueueItem {
  latest_review: { id: string; review_state: string; source_versions: unknown; created_at: string } | null;
  decision: { id: string; outcome: string; decision_version: number; notice_state: string; created_at: string } | null;
  current_offer: AdmissionsOfferHistoryItem | null;
  offer_history: AdmissionsOfferHistoryItem[];
  capacity_reservation: {
    id: string; offer_id: string; state: string; expires_at: string; released_at: string | null;
  } | null;
  offer_response: {
    id: string; offer_id: string; offer_version: number; response: string;
    capacity_outcome: string; created_at: string;
  } | null;
  /** IANA zone of the school, when the server returns it; never guessed from the device. */
  school_timezone?: string | null;
}

/** FR-003 minimum decision packet: a closed field allowlist, never evidence bytes. */
export interface AdmissionsReviewerPacket {
  application_id: string;
  organization_id: string;
  application_state: string;
  application_version: number;
  evidence_requests: { id: string; purpose: string; delivery_state: string; created_at: string }[];
  corrections: { correction_version: number; base_version: number; correction_kind: string; created_at: string }[];
  latest_review: { review_state: string; source_versions: unknown; created_at: string } | null;
  evidence_changed_since_review: boolean | null;
  /** Optional: shown only labelled "evidence only"; never a decision basis. */
  score?: number | string | null;
  /** Optional: a possible duplicate or shared contact. Nothing is merged automatically. */
  duplicate_contact_warning?: boolean | null;
}

function pageParams(organizationId: string, p: { state?: string; cursor?: string | null; limit?: number }) {
  const limit = Math.max(1, Math.min(ADMISSIONS_MAX_PAGE, Math.trunc(p.limit ?? ADMISSIONS_DEFAULT_PAGE)));
  return {
    organization_id: organizationId,
    limit,
    ...(p.state ? { state: p.state } : {}),
    ...(p.cursor ? { cursor: p.cursor } : {}),
  };
}

const seg = (id: string) => encodeURIComponent(id);

export async function listAdmissionsApplications(p: {
  organizationId: string; state?: AdmissionsApplicationState; cursor?: string | null; limit?: number;
}): Promise<AdmissionsPage<AdmissionsApplicationQueueItem>> {
  const { data } = await backendApi.get<AdmissionsPage<AdmissionsApplicationQueueItem>>(
    '/admissions/applications',
    { params: pageParams(p.organizationId, p) },
  );
  return data;
}

export async function getAdmissionsApplication(
  organizationId: string,
  applicationId: string,
): Promise<AdmissionsApplicationReadModel> {
  const { data } = await backendApi.get<AdmissionsApplicationReadModel>(
    `/admissions/applications/${seg(applicationId)}`,
    { params: { organization_id: organizationId } },
  );
  return data;
}

export async function getAdmissionsReviewPacket(
  organizationId: string,
  applicationId: string,
): Promise<AdmissionsReviewerPacket> {
  const { data } = await backendApi.get<AdmissionsReviewerPacket>(
    `/admissions/applications/${seg(applicationId)}/review-packet`,
    { params: { organization_id: organizationId } },
  );
  return data;
}

// --- Mutations ---------------------------------------------------------------

async function postWithIntent<T>(path: string, body: AdmissionsIntentScope & object): Promise<T> {
  const { data } = await backendApi.post<T>(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  return data;
}

export interface RecordReviewBody extends AdmissionsIntentScope {
  state: 'IN_REVIEW' | 'READY_FOR_DECISION';
  source_versions: Record<string, string | number | boolean>;
  conflict_declaration: boolean;
}
export const recordAdmissionsReview = (applicationId: string, body: RecordReviewBody) =>
  postWithIntent<{ id: string }>(`/admissions/applications/${seg(applicationId)}/reviews`, body);

export interface RecordDecisionBody extends AdmissionsIntentScope {
  outcome: 'ADMIT' | 'REJECT';
  reasons: string[];
  base_versions: { application_version: number };
}
export interface AdmissionsDecisionView {
  id: string; application_id: string; outcome: string; decision_version: number;
  notice_state: string; created_at: string;
}
export const recordAdmissionsDecision = (applicationId: string, body: RecordDecisionBody) =>
  postWithIntent<AdmissionsDecisionView>(`/admissions/applications/${seg(applicationId)}/decision`, body);

export interface IssueOfferBody extends AdmissionsIntentScope {
  terms_version: string;
  expires_at: string;
  local_deadline: string;
  base_offer_version: number;
}
export const issueAdmissionsOffer = (decisionId: string, body: IssueOfferBody) =>
  postWithIntent<AdmissionsOfferHistoryItem>(`/admissions/decisions/${seg(decisionId)}/offers`, body);

export interface ReserveCapacityBody extends AdmissionsIntentScope {
  programme_id: string;
  period_id: string;
}
export const reserveAdmissionsCapacity = (offerId: string, body: ReserveCapacityBody) =>
  postWithIntent<{ id: string; state: string; expires_at: string }>(
    `/admissions/offers/${seg(offerId)}/capacity-reservations`, body,
  );

export interface RespondOfferBody extends AdmissionsIntentScope {
  response: 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';
  offer_version: number;
}
export const respondAdmissionsOffer = (offerId: string, body: RespondOfferBody) =>
  postWithIntent<{ id: string; response: string; capacity_outcome: string }>(
    `/admissions/offers/${seg(offerId)}/response`, body,
  );

export interface CorrectApplicationBody extends AdmissionsIntentScope {
  base_version: number;
  correction_kind: 'EVIDENCE_CHANGED' | 'IDENTITY_MISTAKEN';
  reason: string;
}
export const correctAdmissionsApplication = (applicationId: string, body: CorrectApplicationBody) =>
  postWithIntent<{ id: string; correction_version: number }>(
    `/admissions/applications/${seg(applicationId)}/corrections`, body,
  );

export const withdrawAdmissionsApplication = (applicationId: string, body: AdmissionsIntentScope) =>
  postWithIntent<{ id: string; capacity_outcome: string }>(
    `/admissions/applications/${seg(applicationId)}/withdrawal`, body,
  );

export interface AdmissionsAppealView {
  id: string; application_id: string; decision_id: string; appeal_state: string;
  resolution: string | null; resolved_at: string | null; created_at: string;
}
export const fileAdmissionsAppeal = (decisionId: string, body: AdmissionsIntentScope & { reason: string }) =>
  postWithIntent<AdmissionsAppealView>(`/admissions/decisions/${seg(decisionId)}/appeals`, body);

export interface ResolveAppealBody extends AdmissionsIntentScope {
  resolution: 'CONFIRMED' | 'REFERRED';
  reason: string;
}
export const resolveAdmissionsAppeal = (appealId: string, body: ResolveAppealBody) =>
  postWithIntent<AdmissionsAppealView>(`/admissions/appeals/${seg(appealId)}/resolution`, body);

// --- Leads (FR-013 to FR-015) -------------------------------------------------

export const ADMISSIONS_LEAD_CHANNELS = ['EMAIL', 'PHONE', 'SMS', 'WHATSAPP'] as const;
export type AdmissionsLeadChannel = (typeof ADMISSIONS_LEAD_CHANNELS)[number];
export const ADMISSIONS_LEAD_DISPOSITIONS = [
  'CONTACTED', 'NO_ANSWER', 'PROVIDER_TIMEOUT', 'WRONG_RECIPIENT', 'OPT_OUT',
  'APPROVED_FOR_APPLICATION', 'NOT_PURSUED',
] as const;
export type AdmissionsLeadDisposition = (typeof ADMISSIONS_LEAD_DISPOSITIONS)[number];
export const ADMISSIONS_LEAD_STATES = ['PENDING_FOLLOW_UP', 'CONVERTED', 'CLOSED'] as const;
export type AdmissionsLeadState = (typeof ADMISSIONS_LEAD_STATES)[number];

export interface AdmissionsLeadInboxItem {
  id: string;
  purpose: string;
  channel: string;
  contact_name: string;
  contact_value: string;
  lead_state: string;
  received_at: string;
  retention_expires_at: string;
  latest_disposition: string | null;
  /** Shown when the server returns them; never inferred on the client. */
  assigned_owner_id?: string | null;
  opted_out?: boolean | null;
}

export interface AdmissionsLeadFollowUpItem {
  id: string;
  purpose: string;
  channel: string;
  disposition: string;
  delivery_failed: boolean;
  assigned_owner_id: string;
  recorded_by: string;
  created_at: string;
}
export interface AdmissionsLeadFollowUpHistory extends AdmissionsPage<AdmissionsLeadFollowUpItem> {
  opted_out: boolean;
}

export async function listAdmissionsLeads(p: {
  organizationId: string; state?: AdmissionsLeadState; cursor?: string | null; limit?: number;
}): Promise<AdmissionsPage<AdmissionsLeadInboxItem>> {
  const { data } = await backendApi.get<AdmissionsPage<AdmissionsLeadInboxItem>>('/leads', {
    params: pageParams(p.organizationId, p),
  });
  return data;
}

export async function listAdmissionsLeadFollowUps(p: {
  organizationId: string; leadId: string; cursor?: string | null; limit?: number;
}): Promise<AdmissionsLeadFollowUpHistory> {
  const { data } = await backendApi.get<AdmissionsLeadFollowUpHistory>(
    `/leads/${seg(p.leadId)}/follow-ups`,
    { params: pageParams(p.organizationId, p) },
  );
  return data;
}

export interface RecordFollowUpBody extends AdmissionsIntentScope {
  purpose: string;
  channel: AdmissionsLeadChannel;
  disposition: AdmissionsLeadDisposition;
  assigned_owner_id: string;
}
export const recordAdmissionsLeadFollowUp = (leadId: string, body: RecordFollowUpBody) =>
  postWithIntent<{ id: string; disposition: string; lead_state: string }>(
    `/leads/${seg(leadId)}/follow-ups`, body,
  );

export interface AdmissionsLeadConversionView {
  id: string; lead_id: string; application_id: string; application_state: string; created_at: string;
}
export const convertAdmissionsLead = (leadId: string, body: AdmissionsIntentScope) =>
  postWithIntent<AdmissionsLeadConversionView>(`/leads/${seg(leadId)}/conversion`, body);
