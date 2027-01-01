/**
 * features/feature-09 US-09.2 (FR-007 to FR-011). Moderation workspace client.
 * Routes: backend/src/communication/moderation/*.controller.ts. Every mutation
 * carries intent_id plus the matching Idempotency-Key header.
 */

import { backendApi } from './backendApi';
import { idempotentPost } from './comm-safety';

export type ModerationState =
  | 'reported'
  | 'triaged'
  | 'closed'
  | 'decided_violation'
  | 'restricted'
  | 'appealed'
  | 'appeal_resolved'
  | 'restored';

export interface ModerationStep {
  id: string;
  seq: number;
  kind: 'TRIAGE' | 'DECISION' | 'RESTRICTION' | 'APPEAL' | 'OUTCOME' | 'RESTORATION' | string;
  outcome: string;
  reasons: string;
  created_at: string;
}

/** Minimum projection: no content, only a digest of the reported content. */
export interface ModerationCase {
  report_id: string;
  state: ModerationState | string;
  purpose: string;
  reason_code: string;
  evidence_digest: string;
  steps: ModerationStep[];
}

export interface ModerationCaseSummary {
  report_id: string;
  state: ModerationState | string;
  purpose: string;
  reason_code: string;
  evidence_digest?: string;
  reported_at?: string;
}

export interface ModerationCasePage {
  items: ModerationCaseSummary[];
  nextCursor: string | null;
  /** FR-024.b: grant approvers only; null = not counted; absent = not given. */
  withoutSchoolCount?: number | null;
}

export const MODERATION_PAGE_SIZE = 25;

/**
 * GET /communication/moderation/cases (FR-011; minimum projection, keyset-paginated,
 * default 25, max 100). Backend contract: query { limit, after }, response
 * { data: CommModerationCaseSummaryDto[], meta: { limit, hasMore, nextCursor } }.
 * Cases carry no school id (conversations are tenant-scoped), so no organization
 * parameter is sent; the backend's forbidNonWhitelisted would refuse one.
 */
export async function fetchModerationCases(
  _organizationId: string | null,
  cursor?: string,
): Promise<ModerationCasePage> {
  const { data } = await backendApi.get<{
    data?: ModerationCaseSummary[];
    meta?: { nextCursor?: string | null; without_school_count?: number | null };
  }>('/communication/moderation/cases', {
    params: {
      limit: MODERATION_PAGE_SIZE,
      ...(cursor ? { after: cursor } : {}),
    },
  });
  const items = Array.isArray(data?.data) ? data.data : [];
  const next = data?.meta?.nextCursor ?? null;
  return {
    items,
    nextCursor: typeof next === 'string' ? next : null,
    withoutSchoolCount: data?.meta?.without_school_count,
  };
}

export async function fetchModerationCase(reportId: string): Promise<ModerationCase> {
  const { data } = await backendApi.get<ModerationCase>(
    `/communication/moderation/cases/${reportId}`,
  );
  return data;
}

interface ReasonedInput {
  intent_id: string;
  reasons: string;
}

const caseBase = (reportId: string) => `/communication/moderation/cases/${reportId}`;

export function triageCase(
  reportId: string,
  input: ReasonedInput & { outcome: 'accept' | 'decline' },
): Promise<ModerationStep> {
  return idempotentPost<ModerationStep>(`${caseBase(reportId)}/triage`, { ...input });
}

export function decideCase(
  reportId: string,
  input: ReasonedInput & { outcome: 'violation' | 'no_violation' },
): Promise<ModerationStep> {
  return idempotentPost<ModerationStep>(`${caseBase(reportId)}/decision`, { ...input });
}

export function resolveAppeal(
  reportId: string,
  input: ReasonedInput & { outcome: 'upheld' | 'overturned'; reviewed_version: number },
): Promise<ModerationStep> {
  return idempotentPost<ModerationStep>(`${caseBase(reportId)}/appeal-outcome`, {
    ...input,
  });
}

export const RESTRICTION_SCOPES = ['message', 'conversation_send'] as const;
export type RestrictionScope = (typeof RESTRICTION_SCOPES)[number];
export const RESTRICTION_MAX_HOURS = 8760;

export interface RestrictInput extends ReasonedInput {
  reviewed_version: number;
  scope: RestrictionScope;
  duration_hours: number;
  conditions: string;
  notice: string;
}

export interface RestrictionResult {
  step: ModerationStep;
  restriction: {
    id: string;
    scope: string;
    conditions: string;
    notice: string;
    starts_at: string;
    expires_at: string;
    appeal_available: boolean;
  };
}

export function restrictUnderDecision(
  decisionId: string,
  input: RestrictInput,
): Promise<RestrictionResult> {
  return idempotentPost<RestrictionResult>(
    `/communication/moderation/decisions/${decisionId}/restrictions`,
    { ...input },
  );
}

export const REMEDY_KINDS = [
  'participant_access',
  'message_visibility',
  'file_access',
  'recipient_relationship',
] as const;
export type RemedyKind = (typeof REMEDY_KINDS)[number];

export const RELATIONSHIP_PURPOSES = [
  'guardian_messaging',
  'payer_notices',
  'pickup_coordination',
  'emergency_contact',
] as const;
export type RelationshipPurpose = (typeof RELATIONSHIP_PURPOSES)[number];

export interface Remedy {
  kind: RemedyKind;
  target_ref: string;
  purpose?: RelationshipPurpose | null;
}

/** FR-024.c: one record of the case a remedy may name. The label names no one. */
export interface RemedyTarget {
  kind: RemedyKind;
  target_ref: string;
  label: string;
  purpose: RelationshipPurpose | null;
}

export interface RemedyTargets {
  data: RemedyTarget[];
  /** False when the server left some targets out. */
  complete: boolean;
}

/** GET /communication/moderation/decisions/:decisionId/remedy-targets. */
export async function fetchRemedyTargets(decisionId: string): Promise<RemedyTargets> {
  const { data } = await backendApi.get<RemedyTargets>(
    `/communication/moderation/decisions/${decisionId}/remedy-targets`,
  );
  if (!Array.isArray(data?.data)) throw new Error('remedy targets: unreadable answer');
  return data;
}

export interface RestorationResult {
  step: ModerationStep;
  remedies: Array<{
    kind: string;
    target_ref: string;
    purpose: string | null;
    result: 'restored' | 'not_restored_access_revoked' | 'not_restored_not_in_case' | string;
    checked_at: string;
  }>;
}

export function restoreUnderDecision(
  decisionId: string,
  input: ReasonedInput & { remedies: Remedy[] },
): Promise<RestorationResult> {
  return idempotentPost<RestorationResult>(
    `/communication/moderation/decisions/${decisionId}/restorations`,
    { ...input },
  );
}

/** The decision step a restriction or restoration acts under (latest DECISION). */
export function latestDecisionId(steps: readonly ModerationStep[]): string | null {
  const decisions = steps.filter((s) => s.kind === 'DECISION');
  if (decisions.length === 0) return null;
  return decisions.reduce((a, b) => (b.seq > a.seq ? b : a)).id;
}
