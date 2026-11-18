import { backendApi } from '@/lib/api/backend-api-client';

/**
 * features/feature-62 FR-019 / US-62.8: portal client for professional
 * registration PREPARATION (advisor/registrar view). Calls the NestJS backend
 * only. Every mutation carries an Idempotency-Key header plus a body intent_id;
 * a retry of the same attempt reuses both so the server returns the same case
 * or binding. Nothing here submits to a regulator or claims a registration.
 */

export const PREPARATION_ONLY_LABEL = 'Preparation only - this is not a registration or a licence';

export const EVIDENCE_SOURCES = ['institution_record', 'uploaded_document', 'placement_dates'] as const;
export type EvidenceSource = (typeof EVIDENCE_SOURCES)[number];

export type ItemState = 'verified' | 'pending' | 'expired' | 'disputed' | 'unverified' | 'missing';

export interface RegistrationCase {
  id: string;
  stable_id: string;
  version_no: number;
  supersedes_id: string | null;
  regulator_ref: string;
  jurisdiction_code: string;
  route_ref: string;
  checklist_version_ref: string;
  state: 'open' | 'stale' | string;
  stale_reason: string | null;
  label: string;
}

export interface EvidenceBinding {
  id: string;
  checklist_item_id: string;
  evidence_source: EvidenceSource | string;
  verification_state: Exclude<ItemState, 'missing'> | string;
  supersedes_id: string | null;
  expires_at: string | null;
}

export interface ReadinessItem {
  checklist_item_id: string;
  item_key: string;
  label: string;
  state: ItemState | string;
  requires_verified: boolean;
  satisfied: boolean;
  binding_id: string | null;
}

export interface Readiness {
  label: string;
  case_id: string;
  case_version_no: number;
  regulator_ref: string;
  jurisdiction_code: string;
  route_ref: string;
  checklist_version_ref: string;
  current_checklist_version_ref: string | null;
  stale: boolean;
  stale_reason: string | null;
  preparation_ready: boolean;
  submitted_to_regulator: false;
  items: ReadinessItem[];
}

export interface CreateCaseInput {
  organization_id: string;
  learner_student_id: string;
  regulator_ref: string;
  jurisdiction_code: string;
  route_ref: string;
  supersedes_case_id?: string | null;
}

export interface BindEvidenceInput {
  checklist_item_id: string;
  evidence_source: EvidenceSource;
  evidence_ref: string;
  supersedes_binding_id?: string | null;
}

export interface Attempt {
  intentId: string;
  idempotencyKey: string;
}

export function newAttempt(): Attempt {
  const id = crypto.randomUUID();
  return { intentId: id, idempotencyKey: id.replace(/-/g, '') };
}

const BASE = '/university/professional-registration/cases';
const headers = (attempt: Attempt) => ({ 'Idempotency-Key': attempt.idempotencyKey });

export async function createCase(attempt: Attempt, input: CreateCaseInput): Promise<RegistrationCase> {
  const body: Record<string, unknown> = { intent_id: attempt.intentId, ...input };
  if (!input.supersedes_case_id) delete body.supersedes_case_id;
  const { data } = await backendApi.post<RegistrationCase>(BASE, body, { headers: headers(attempt) });
  return data;
}

export async function bindEvidence(
  caseId: string,
  attempt: Attempt,
  input: BindEvidenceInput,
): Promise<EvidenceBinding> {
  const body: Record<string, unknown> = { intent_id: attempt.intentId, ...input };
  if (!input.supersedes_binding_id) delete body.supersedes_binding_id;
  const { data } = await backendApi.post<EvidenceBinding>(
    `${BASE}/${encodeURIComponent(caseId)}/evidence`,
    body,
    { headers: headers(attempt) },
  );
  return data;
}

export async function getReadiness(caseId: string): Promise<Readiness> {
  const { data } = await backendApi.get<Readiness>(`${BASE}/${encodeURIComponent(caseId)}/readiness`);
  return data;
}

/** The server's stable error code (clients discriminate by code). */
export function errorCode(error: unknown): string | null {
  const response = (error as { response?: { data?: unknown } })?.response?.data;
  if (!response || typeof response !== 'object') return null;
  const direct = (response as { code?: unknown }).code;
  if (typeof direct === 'string') return direct;
  const nested = (response as { error?: { code?: unknown } }).error?.code;
  return typeof nested === 'string' ? nested : null;
}

/** A refusal the caller is not authorized to bypass (capability/profile gate). */
export function isDenied(error: unknown): boolean {
  const status = (error as { response?: { status?: unknown } })?.response?.status;
  return status === 401 || status === 403;
}

export const VERSION_CONFLICT = 'TERTIARY.VERSION.CONFLICT';
export const INTENT_CONFLICT = 'TERTIARY.INTENT.CONFLICT';
export const CHECKLIST_MISSING = 'TERTIARY.REGISTRATION.CHECKLIST_MISSING';

const STATE_TEXT: Record<ItemState, string> = {
  verified: 'Verified',
  pending: 'Pending',
  expired: 'Expired',
  disputed: 'Disputed',
  unverified: 'Unverified',
  missing: 'Missing',
};

/** Status is always shown as text, never by colour alone. */
export function itemStateText(state: string): string {
  return STATE_TEXT[state as ItemState] ?? 'Missing';
}

export function messageFor(error: unknown): string {
  const code = errorCode(error);
  if (isDenied(error)) return 'You are not authorized for registration preparation at this school.';
  if (code === VERSION_CONFLICT) return 'This case changed since you opened it. Reload the readiness and try again.';
  if (code === INTENT_CONFLICT) return 'This attempt was already used with different details. Start a new attempt.';
  if (code === CHECKLIST_MISSING) {
    return 'No effective regulator checklist exists for this regulator, jurisdiction and route.';
  }
  return 'The request could not be completed. This screen needs a connection.';
}
