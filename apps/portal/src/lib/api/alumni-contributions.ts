// Alumni contribution families (feature 44, US-44.1..US-44.4).
//
// Typed calls to the NestJS contribution operations, through backendApi only
// (no Supabase). Wire shapes mirror backend/src/alumni/dto/
// alumni-contribution-read.dto.ts, alumni-contribution-model.dto.ts and
// alumni-contribution-custody.dto.ts. No request type here has an amount, tax
// or receipt property (FR-005, FR-009): money is only a finance settlement
// reference, and the backend whitelist refuses any other key with 400.
//
// Every mutation carries a client-generated `intent_id`, also sent as the
// `Idempotency-Key` header. A retry after a lost response must reuse the SAME
// intent and the SAME body (the server then returns the original result);
// callers get the intent from createContributionIntentId() once per attempt.

import { backendApi } from './backendApi';

// ---- Read contract ----

export const CONTRIBUTION_FAMILIES = ['finance', 'in_kind', 'engagement', 'LEGACY_UNVERIFIED'] as const;
export type ContributionFamily = (typeof CONTRIBUTION_FAMILIES)[number];

/** One authoritative instant (FR-007). Never derived from another instant. */
export interface ContributionInstant {
  /** School-local value as written by the source, e.g. 2026-04-10T09:15:00. */
  local: string;
  timezone_calendar_version: string;
  source: string;
}

export const CONTRIBUTION_INSTANT_FIELDS = [
  'offer_at',
  'receipt_at',
  'acceptance_at',
  'allocation_at',
  'service_completed_at',
] as const;
export type ContributionInstantField = (typeof CONTRIBUTION_INSTANT_FIELDS)[number];
export type ContributionInstants = Record<ContributionInstantField, ContributionInstant | null>;

export interface ContributionItem {
  id: string;
  family: ContributionFamily | string;
  /** State of the family's own lifecycle; there is no shared "completed" status. */
  state: string;
  alumni_id: string;
  relationship_version_id: string | null;
  /** Exact finance settlement reference: the only money source (FR-005). */
  finance_settlement_id: string | null;
  instants: ContributionInstants;
}

export interface ContributionPage {
  items: ContributionItem[];
  next_cursor: string | null;
}

export type CustodyOutcome = 'pending' | 'received' | 'partially_received' | 'not_received';

export interface ContributionAcceptanceVersion {
  version_no: number;
  valuation_policy_version_id: string;
  custody_outcome: CustodyOutcome | string;
  accepted_at: string;
  corrects_version_no: number | null;
}

export interface ContributionCustodyCompletion {
  acceptance_version_no: number;
  evidence_reference: string;
  custody_outcome: 'received' | 'partially_received' | string;
  completed_at: string;
}

export interface ContributionDetail extends ContributionItem {
  restricted_allocation_id: string | null;
  /** In-kind only, newest first, at most 100. */
  acceptance_versions: ContributionAcceptanceVersion[];
  acceptance_versions_truncated: boolean;
  custody_completion: ContributionCustodyCompletion | null;
  /** Null when no valuation policy is approved: acceptance is then refused. */
  approved_valuation_policy_version_id: string | null;
}

export interface ContributionListParams {
  family?: ContributionFamily;
  state?: string;
  alumni_id?: string;
  /** School-local YYYY-MM-DD, matched against the offer instant. */
  from?: string;
  to?: string;
  /** Keyset cursor: id of the last row of the prior page. */
  after?: string;
  /** 1..100, default 25 server-side. */
  limit?: number;
}

export const CONTRIBUTION_PAGE_SIZE = 25;
export const CONTRIBUTION_MAX_PAGE_SIZE = 100;

export async function listAlumniContributions(
  params: ContributionListParams = {},
): Promise<ContributionPage> {
  const limit = Math.min(Math.max(params.limit ?? CONTRIBUTION_PAGE_SIZE, 1), CONTRIBUTION_MAX_PAGE_SIZE);
  const query: Record<string, string | number> = { limit };
  for (const key of ['family', 'state', 'alumni_id', 'from', 'to', 'after'] as const) {
    const value = params[key];
    if (value) query[key] = value;
  }
  const { data } = await backendApi.get<ContributionPage>('/alumni/contributions', { params: query });
  return { items: data?.items ?? [], next_cursor: data?.next_cursor ?? null };
}

export async function getAlumniContribution(id: string): Promise<ContributionDetail> {
  const { data } = await backendApi.get<ContributionDetail>(
    `/alumni/contributions/${encodeURIComponent(id)}`,
  );
  return data;
}

// ---- Write contract ----

export interface ContributionIntent {
  intent_id: string;
}

export function createContributionIntentId(): string {
  return crypto.randomUUID();
}

/** POST one intent-carrying mutation; the intent is also the Idempotency-Key. */
async function postIntent<TResult>(url: string, input: ContributionIntent): Promise<TResult> {
  const { data } = await backendApi.post<TResult>(url, input, {
    headers: { 'Idempotency-Key': input.intent_id },
  });
  return data;
}

function contributionPath(id: string, action: 'accept' | 'complete' | 'corrections'): string {
  return `/alumni/contributions/${encodeURIComponent(id)}/${action}`;
}

export interface ContributionOfferInput extends ContributionIntent {
  family: 'in_kind' | 'engagement';
  relationship_version_id: string;
  in_kind_aggregate_id?: string;
  engagement_aggregate_id?: string;
  description: string;
}

export interface ContributionOfferResult {
  id: string;
  state: 'OFFERED';
  settled: false;
  custody: false;
  completed: false;
  monetary_amount: null;
  tax_treatment: 'not_determined';
}

/** Spec API path: POST /alumni/{alumniId}/contributions/offers (no money field). */
export function offerAlumniContribution(
  alumniId: string,
  input: ContributionOfferInput,
): Promise<ContributionOfferResult> {
  return postIntent(`/alumni/${encodeURIComponent(alumniId)}/contributions/offers`, input);
}

export interface ContributionAcceptInput extends ContributionIntent {
  relationship_version_id: string;
  /** Acceptance version the caller last saw; 0 before the first. */
  expected_version?: number;
}

export interface ContributionAcceptResult {
  id: string;
  acceptance_id: string;
  acceptance_version: number;
  state: 'ACCEPTED';
  custody_outcome: string;
}

export function acceptAlumniContribution(
  id: string,
  input: ContributionAcceptInput,
): Promise<ContributionAcceptResult> {
  return postIntent(contributionPath(id, 'accept'), input);
}

export interface ContributionFinanceLinkInput extends ContributionIntent {
  alumni_id: string;
  relationship_version_id: string;
  finance_settlement_id: string;
  restricted_allocation_id?: string;
  mandate_id?: string;
  correction_id?: string;
  /** Must equal the settlement currency; the amount is read from the ledger. */
  currency: string;
}

export interface ContributionFinanceLinkResult {
  id: string;
  family: 'finance';
  state: string;
}

export function linkAlumniFinanceContribution(
  input: ContributionFinanceLinkInput,
): Promise<ContributionFinanceLinkResult> {
  return postIntent('/alumni/contributions/finance-links', input);
}

export interface ContributionCompleteInput extends ContributionIntent {
  evidence_reference: string;
  custody_outcome: 'received' | 'partially_received';
  expected_version?: number;
}

export interface ContributionCorrectInput extends ContributionIntent {
  reason: string;
  custody_outcome: 'received' | 'partially_received' | 'not_received';
  expected_version?: number;
}

export function completeAlumniContribution(id: string, input: ContributionCompleteInput): Promise<unknown> {
  return postIntent(contributionPath(id, 'complete'), input);
}

export function correctAlumniContribution(id: string, input: ContributionCorrectInput): Promise<unknown> {
  return postIntent(contributionPath(id, 'corrections'), input);
}

// ---- Engagement (service) lifecycle: OFFERED -> SCHEDULED -> COMPLETED_EVIDENCED ----
//
// Same accept/complete operations as in-kind, with the engagement body. There
// is no money, value, tax or receipt property; completion requires its own
// evidence reference (US-44.1, FR-001, FR-007).

export interface EngagementScheduleInput extends ContributionIntent {
  relationship_version_id: string;
  /** ISO-8601 instant of the planned service; the server binds the school calendar. */
  scheduled_at: string;
  expected_version?: number;
}

export interface EngagementCompleteInput extends ContributionIntent {
  relationship_version_id: string;
  /** Independent evidence of the performed service; required, never blank. */
  completion_evidence_ref: string;
  expected_version?: number;
}

export interface EngagementTransitionResult {
  id: string;
  state: 'SCHEDULED' | 'COMPLETED_EVIDENCED' | string;
}

export function scheduleAlumniEngagement(id: string, input: EngagementScheduleInput): Promise<EngagementTransitionResult> {
  return postIntent(contributionPath(id, 'accept'), input);
}

export function completeAlumniEngagement(id: string, input: EngagementCompleteInput): Promise<EngagementTransitionResult> {
  return postIntent(contributionPath(id, 'complete'), input);
}

export {
  classifyContributionError,
  type ContributionFailure,
  type ContributionFailureKind,
} from './alumni-contribution-errors';
