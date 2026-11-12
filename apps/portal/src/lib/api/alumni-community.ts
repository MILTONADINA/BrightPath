// Alumni newsletter and community API (feature 47: FR-005, FR-008, FR-009;
// US-47.3, US-47.5, US-47.6). Staff-facing portal client over the NestJS
// routes in backend/src/alumni/alumni-communications.controller.ts and
// alumni-community.controller.ts. JWT-auth; tenant and principal come from the
// token server-side and are never sent in a body.
//
// Every mutation carries one client intent: the same UUID travels as the
// `Idempotency-Key` header and as the body `intent_id`, so a retry of the same
// request replays the committed result instead of duplicating it. A new intent
// must be minted whenever the request content changes (the backend refuses a
// reused intent with a different digest).

import { backendApi } from './backendApi';

// ---- Closed vocabularies (mirror backend capabilities file) ----

/** Approved newsletter content blocks only (FR-005). */
export const NEWSLETTER_CONTENT_KINDS = ['INSTITUTION_UPDATE', 'EVENT', 'ACHIEVEMENT'] as const;
export type NewsletterContentKind = (typeof NEWSLETTER_CONTENT_KINDS)[number];

/** News, forum and gallery spaces (FR-008). */
export const COMMUNITY_SPACES = ['news', 'forum', 'gallery'] as const;
export type CommunitySpace = (typeof COMMUNITY_SPACES)[number];

/** Publish-gate refusal reasons returned in `details.missing` (FR-009). */
export const COMMUNITY_LINK_MISSING_REASONS = [
  'owner',
  'privacy_notice',
  'moderation_notice',
  'exit_path',
  'url_not_https',
] as const;
export type CommunityLinkMissingReason = (typeof COMMUNITY_LINK_MISSING_REASONS)[number];

// ---- Wire types ----

export interface NewsletterItemInput {
  kind: NewsletterContentKind;
  body: string;
}

export interface ComposeNewsletterInput {
  organization_id: string;
  title: string;
  items: NewsletterItemInput[];
}

export interface NewsletterState {
  id: string;
  status: string;
  version: number;
  /** Present on approve: dispatches queued for explicit newsletter consents; null on replay. */
  queued?: number | null;
}

export interface PublishCommunityLinkInput {
  organization_id: string;
  provider_label: string;
  title: string;
  url: string;
  owner_principal_id?: string;
  privacy_notice_ref?: string;
  moderation_notice_ref?: string;
  exit_path?: string;
}

export interface CommunityLink {
  id: string;
  provider_label: string;
  title: string;
  url: string;
  owner_principal_id: string;
  privacy_notice_ref: string;
  moderation_notice_ref: string;
  exit_path: string;
  state: string;
  /** Server-supplied "not endorsed by BrightPath" text; shown verbatim. */
  disclaimer: string;
}

export interface CommunityLinkPage {
  items: CommunityLink[];
  next_cursor: string | null;
}

export interface CommunityLinkReportResult {
  report_id: string;
  link_id: string;
  exit_path: string;
}

export interface CommunityLinkWithdrawResult {
  link_id: string;
  state: string;
  exit_path: string;
}

/**
 * Raw space answer. The panel treats a space as available ONLY when
 * `available === true`, the space echoes the request and a non-empty
 * moderated service reference is bound (deny by default, FR-008).
 */
export interface CommunitySpaceBinding {
  space: CommunitySpace;
  available: boolean;
  moderated_service_ref: string;
}

// ---- Intent ----

export function newIntentId(): string {
  return crypto.randomUUID();
}

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

// ---- Newsletters (FR-005, US-47.3) ----

/** Compose a DRAFT newsletter (alumni.newsletter.compose). Never approves. */
export async function composeNewsletter(
  input: ComposeNewsletterInput,
  intentId: string,
): Promise<NewsletterState> {
  const { data } = await backendApi.post<NewsletterState>(
    '/alumni/newsletters',
    { ...input, intent_id: intentId },
    intentHeaders(intentId),
  );
  return data;
}

/** Approve a DRAFT at the version read (alumni.newsletter.approve). Separate act. */
export async function approveNewsletter(
  newsletterId: string,
  expectedVersion: number,
  intentId: string,
): Promise<NewsletterState> {
  const { data } = await backendApi.post<NewsletterState>(
    `/alumni/newsletters/${encodeURIComponent(newsletterId)}/approve`,
    { intent_id: intentId, expected_version: expectedVersion },
    intentHeaders(intentId),
  );
  return data;
}

// ---- Community links (FR-009, US-47.6) ----

export async function publishCommunityLink(
  input: PublishCommunityLinkInput,
  intentId: string,
): Promise<CommunityLink> {
  const { data } = await backendApi.post<CommunityLink>(
    '/alumni/community-links',
    { ...input, intent_id: intentId },
    intentHeaders(intentId),
  );
  return data;
}

/** One keyset page (limit clamped to 1..100, default 25). */
export async function fetchCommunityLinks(
  params: { cursor?: string | null; limit?: number } = {},
): Promise<CommunityLinkPage> {
  const limit = Math.min(Math.max(Math.trunc(params.limit ?? 25), 1), 100);
  const { data } = await backendApi.get<CommunityLinkPage>('/alumni/community-links', {
    params: { limit, ...(params.cursor ? { cursor: params.cursor } : {}) },
  });
  return { items: data?.items ?? [], next_cursor: data?.next_cursor ?? null };
}

export async function reportCommunityLink(
  linkId: string,
  reason: string,
  intentId: string,
): Promise<CommunityLinkReportResult> {
  const { data } = await backendApi.post<CommunityLinkReportResult>(
    `/alumni/community-links/${encodeURIComponent(linkId)}/reports`,
    { intent_id: intentId, reason },
    intentHeaders(intentId),
  );
  return data;
}

export async function withdrawCommunityLink(
  linkId: string,
  reason: string,
  intentId: string,
): Promise<CommunityLinkWithdrawResult> {
  const { data } = await backendApi.post<CommunityLinkWithdrawResult>(
    `/alumni/community-links/${encodeURIComponent(linkId)}/withdraw`,
    { intent_id: intentId, reason },
    intentHeaders(intentId),
  );
  return data;
}

// ---- Community spaces (FR-008, US-47.5) ----

export async function fetchCommunitySpace(space: CommunitySpace): Promise<CommunitySpaceBinding> {
  const { data } = await backendApi.get<CommunitySpaceBinding>(
    `/alumni/community/${encodeURIComponent(space)}`,
  );
  return data;
}

/** Fail closed: only an explicit, matching, moderated binding is available. */
export function isModeratedSpaceAvailable(
  space: CommunitySpace,
  binding: CommunitySpaceBinding | null | undefined,
): boolean {
  if (!binding || binding.available !== true || binding.space !== space) return false;
  return typeof binding.moderated_service_ref === 'string' && binding.moderated_service_ref.trim().length > 0;
}

// ---- Error discrimination (by code, never by status) ----

export interface AlumniCommunityApiError {
  code: string | null;
  missing: CommunityLinkMissingReason[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

/** Read `{ error: { code, details: { missing } } }` (or a legacy top-level code). */
export function readAlumniCommunityError(error: unknown): AlumniCommunityApiError {
  const body = asRecord(asRecord(asRecord(error)?.response)?.data);
  const envelope = asRecord(body?.error) ?? body;
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const details = asRecord(envelope?.details);
  const rawMissing = Array.isArray(details?.missing) ? details.missing : [];
  const missing = rawMissing.filter((m): m is CommunityLinkMissingReason =>
    (COMMUNITY_LINK_MISSING_REASONS as readonly unknown[]).includes(m),
  );
  return { code, missing };
}
