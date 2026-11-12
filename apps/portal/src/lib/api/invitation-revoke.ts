/**
 * Feature 96 (BP-INVITATION-REVOKE-001) — invitation Revoke and Re-issue.
 *
 * Mirrors backend/src/onboarding/invitation-revoke.controller.ts and
 * invitation-reissue.controller.ts. Every call goes through the authenticated
 * `backendApi` client (same-origin /api BFF); nothing here reaches Supabase.
 *
 * - Revoke: the emailed link stops working immediately (FR-007, FR-009).
 * - Re-issue: revoke plus a NEW invitation; a delivered token is never
 *   extended (FR-009, OWNER-INVITE-001).
 *
 * Idempotency (FR-011): one `intent_id` per confirm dialog, sent both as the
 * body `intent_id` and the `Idempotency-Key` header, so a retry of the same
 * confirmation replays instead of acting twice. `base_version` is the row
 * `version` from GET /invitations (compare-and-set, FR-008).
 * Clients discriminate errors by `code`, never by HTTP status.
 */
import { backendApi } from './backendApi';

/** Reason classes only, never free text (FR-010). Mirrors the backend DTO. */
export const INVITATION_REASON_CLASSES = [
  'sent_in_error',
  'wrong_recipient',
  'wrong_role',
  'no_longer_required',
  'suspected_compromise',
] as const;
export type InvitationReasonClass = (typeof INVITATION_REASON_CLASSES)[number];

export interface InvitationActionInput {
  intent_id: string;
  base_version: string;
  reason_class: InvitationReasonClass;
}

export interface InvitationRevokeResult {
  invitation_id: string;
  status: 'revoked';
  version: string;
}

export interface InvitationReissueResult {
  invitation_id: string;
  replaced_invitation_id: string;
  status: 'pending';
  expires_at: string;
  version: string;
  /** false = "delivery not confirmed"; null on an idempotent replay. */
  delivery_confirmed: boolean | null;
}

/** Stable codes the screen discriminates on. */
export const INVITATION_NOT_REVOCABLE = 'INVITATION.NOT_REVOCABLE';
export const INVITATION_INTENT_REUSED = 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

export function newInvitationIntentId(): string {
  return crypto.randomUUID();
}

function post<T>(path: string, input: InvitationActionInput): Promise<T> {
  return backendApi
    .post<T>(path, input, { headers: { 'Idempotency-Key': input.intent_id } })
    .then(({ data }) => data);
}

export function revokeInvitation(
  invitationId: string,
  input: InvitationActionInput,
): Promise<InvitationRevokeResult> {
  return post(`/invitations/${encodeURIComponent(invitationId)}/revoke`, input);
}

export function reissueInvitation(
  invitationId: string,
  input: InvitationActionInput,
): Promise<InvitationReissueResult> {
  return post(`/invitations/${encodeURIComponent(invitationId)}/reissue`, input);
}

export interface InvitationActionError {
  code: string | null;
  status: number | null;
  /** True when no HTTP answer arrived: the outcome is unknown; retry replays. */
  transport: boolean;
}

export function classifyInvitationActionError(error: unknown): InvitationActionError {
  const response = (error as { response?: { status?: number; data?: unknown } } | null)
    ?.response;
  if (!response) return { code: null, status: null, transport: true };
  const body = response.data as
    | { code?: unknown; error?: { code?: unknown }; message?: { code?: unknown } }
    | undefined;
  const raw = body?.error?.code ?? body?.code ?? body?.message?.code;
  return {
    code: typeof raw === 'string' ? raw : null,
    status: typeof response.status === 'number' ? response.status : null,
    transport: false,
  };
}
