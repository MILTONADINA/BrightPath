/**
 * Counseling case API (features/feature-10-counseling.md, API Requirements).
 *
 * Calls the NestJS backend only, through backendApi (same-origin /api BFF).
 * packages/shared has no counseling operations yet, so these wrappers mirror
 * the backend DTOs field for field; they are replaced by the generated
 * projection when it exists.
 *
 * Every mutation sends an Idempotency-Key header and the same value as the
 * body intent_id, as CounselingIdempotencyGuard requires. Nothing here is
 * cached beyond the in-memory query cache: no service worker, no IndexedDB.
 */
import { backendApi } from './backendApi';

import type {
  CaseNoteVersion,
  CaseSummary,
  CounselingPage,
  CreateReferralInput,
  DisclosureDecisionResult,
  DisclosureRequestInput,
  DisclosureRequestResult,
  ReceivedDisclosure,
  ReferralStatus,
  SafeguardingHold,
  SafetyActionRecord,
  SupportActionShare,
  SupportPlan,
} from './counseling-case-types';

export * from './counseling-case-types';
export { classifyCounselingError, counselingSaveText } from './counseling-case-errors';
export type { ClassifiedCounselingError, CounselingFailure } from './counseling-case-errors';

/** Every counseling list is read 25 rows at a time (Screen Requirements). */
export const COUNSELING_PAGE_SIZE = 25;
export const REFERRAL_REASON_MAX = 280;

/** A fresh intent id; one per logical user action, reused on retry. */
export function newIntentId(): string {
  return crypto.randomUUID();
}

function mutationConfig(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

function pageParams(cursor?: string | null) {
  return { params: { limit: COUNSELING_PAGE_SIZE, ...(cursor ? { cursor } : {}) } };
}

const casePath = (caseId: string) => `/counseling/cases/${encodeURIComponent(caseId)}`;

// Referrals (US-10.1)

export async function createReferral(
  input: CreateReferralInput,
  intentId: string
): Promise<ReferralStatus> {
  const { data } = await backendApi.post<ReferralStatus>(
    '/counseling/referrals',
    { ...input, intent_id: intentId },
    mutationConfig(intentId)
  );
  return data;
}

export async function listMyReferrals(cursor?: string | null): Promise<CounselingPage<ReferralStatus>> {
  const { data } = await backendApi.get<CounselingPage<ReferralStatus>>(
    '/counseling/referrals/mine',
    pageParams(cursor)
  );
  return data;
}

// Case summary and notes (US-10.2)

export async function getCaseSummary(caseId: string): Promise<CaseSummary> {
  const { data } = await backendApi.get<CaseSummary>(casePath(caseId));
  return data;
}

export async function listCaseNotes(
  caseId: string,
  cursor?: string | null
): Promise<CounselingPage<CaseNoteVersion>> {
  const { data } = await backendApi.get<CounselingPage<CaseNoteVersion>>(
    `${casePath(caseId)}/notes`,
    pageParams(cursor)
  );
  return data;
}

export async function appendCaseNote(
  caseId: string,
  input: { body: string; base_version?: number },
  intentId: string
): Promise<CaseNoteVersion> {
  const { data } = await backendApi.post<CaseNoteVersion>(
    `${casePath(caseId)}/notes`,
    { ...input, intent_id: intentId },
    mutationConfig(intentId)
  );
  return data;
}

// Support plan, share, withdrawal and safety action (US-10.3)

export async function saveSupportPlan(
  caseId: string,
  input: { goals: string[]; base_version?: number },
  intentId: string
): Promise<SupportPlan> {
  const { data } = await backendApi.put<SupportPlan>(
    `${casePath(caseId)}/support-plan`,
    { ...input, intent_id: intentId },
    mutationConfig(intentId)
  );
  return data;
}

export async function shareSupportAction(
  caseId: string,
  input: { action: string; recipient_principal_id: string; consent_ref: string },
  intentId: string
): Promise<SupportActionShare> {
  const { data } = await backendApi.post<SupportActionShare>(
    `${casePath(caseId)}/support-plan/actions`,
    { ...input, intent_id: intentId },
    mutationConfig(intentId)
  );
  return data;
}

export async function withdrawSupportShare(
  caseId: string,
  actionId: string,
  intentId: string
): Promise<void> {
  await backendApi.delete(
    `${casePath(caseId)}/support-plan/actions/${encodeURIComponent(actionId)}/share`,
    mutationConfig(intentId)
  );
}

export async function recordSafetyAction(
  caseId: string,
  input: { action_code: string; recipient_principal_id: string },
  intentId: string
): Promise<SafetyActionRecord> {
  const { data } = await backendApi.post<SafetyActionRecord>(
    `${casePath(caseId)}/safety-actions`,
    { ...input, intent_id: intentId },
    mutationConfig(intentId)
  );
  return data;
}

// Disclosures (US-10.4)

export async function requestDisclosure(
  caseId: string,
  input: DisclosureRequestInput,
  intentId: string
): Promise<DisclosureRequestResult> {
  const { data } = await backendApi.post<DisclosureRequestResult>(
    `${casePath(caseId)}/disclosures`,
    { ...input, intent_id: intentId },
    mutationConfig(intentId)
  );
  return data;
}

export async function decideDisclosure(
  caseId: string,
  disclosureId: string,
  input: { decision: 'APPROVE' | 'REJECT'; policy_reason_code: string },
  intentId: string
): Promise<DisclosureDecisionResult> {
  const { data } = await backendApi.post<DisclosureDecisionResult>(
    `${casePath(caseId)}/disclosures/${encodeURIComponent(disclosureId)}/decision`,
    { ...input, intent_id: intentId },
    mutationConfig(intentId)
  );
  return data;
}

export async function listReceivedDisclosures(
  cursor?: string | null
): Promise<CounselingPage<ReceivedDisclosure>> {
  const { data } = await backendApi.get<CounselingPage<ReceivedDisclosure>>(
    '/counseling/disclosures/received',
    pageParams(cursor)
  );
  return data;
}

// Safeguarding holds (US-10.5). No legal-hold lift route exists (CTO 2026-11-10).

export async function listSafeguardingHolds(
  caseId: string,
  cursor?: string | null
): Promise<CounselingPage<SafeguardingHold>> {
  const { data } = await backendApi.get<CounselingPage<SafeguardingHold>>(
    `${casePath(caseId)}/safeguarding-holds`,
    pageParams(cursor)
  );
  return data;
}

export async function placeSafeguardingHold(
  caseId: string,
  input: { purpose: string; retention_authority_ref: string; legal_hold?: boolean },
  intentId: string
): Promise<SafeguardingHold> {
  const { data } = await backendApi.post<SafeguardingHold>(
    `${casePath(caseId)}/safeguarding-holds`,
    { ...input, intent_id: intentId },
    mutationConfig(intentId)
  );
  return data;
}

/** Release needs its own capability and is refused while a legal hold exists. */
export async function releaseSafeguardingHold(
  caseId: string,
  holdId: string,
  input: { authority_ref: string },
  intentId: string
): Promise<SafeguardingHold> {
  const { data } = await backendApi.post<SafeguardingHold>(
    `${casePath(caseId)}/safeguarding-holds/${encodeURIComponent(holdId)}/release`,
    input,
    mutationConfig(intentId)
  );
  return data;
}
