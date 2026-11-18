// Feature 45 FR-008 / US-45.6 success-story editor calls. NestJS backend
// only (backendApi), never Supabase.
//
// The wire types are HAND-MIRRORED from
// backend/src/alumni/dto/alumni-success-stories.dto.ts and the rows that
// backend/src/alumni/alumni-success-stories.service.ts returns. OpenAPI is
// not regenerated this round; the integrator replaces these mirrors with the
// generated projection.
//
// READ PATH: the backend exposes NO list or read endpoint for stories
// (controller: POST only). This module therefore invents none. The editor
// works from the draft row returned by createStoryDraft and from the rows each
// later step returns, held in component state only. Nothing is cached.
//
// Every mutation sends the Idempotency-Key header and a body intent_id with
// the SAME value; the caller mints it once per user intent and reuses it
// unchanged on a lost-response replay.

import { backendApi } from './backendApi';

// ---- Vocabulary (mirrors the DTO constants) ----

/** Fields a subject authority can approve. No media in release 1 (files disabled). */
export const STORY_FIELDS = ['NAME', 'GRADUATION_YEAR', 'PROGRAMME', 'HEADLINE', 'BODY'] as const;
export type StoryField = (typeof STORY_FIELDS)[number];
export const STORY_AUDIENCES = ['SCHOOL_STAFF', 'SCHOOL_COMMUNITY', 'PUBLIC'] as const;
export type StoryAudience = (typeof STORY_AUDIENCES)[number];
export type StoryBasis = 'SUBJECT_CONSENT' | 'LAWFUL_BASIS';
export type StoryWithdrawKind = 'WITHDRAWN' | 'CORRECTED';

export const STORY_HEADLINE_MIN = 3;
export const STORY_HEADLINE_MAX = 200;
export const STORY_BODY_MIN = 3;
export const STORY_BODY_MAX = 4000;
export const STORY_REF_MIN = 3;
export const STORY_REF_MAX = 200;

// ---- Request bodies (intent_id is added by the call) ----

export interface StoryDraftInput {
  subject_alumni_id: string;
  headline: string;
  body: string;
}
export interface StoryClaimInput {
  evidence_ref: string;
}
export interface StorySubjectAuthorityInput {
  basis: StoryBasis;
  receipt_ref: string;
  approved_fields: StoryField[];
}
export interface StoryPublishInput {
  audience: StoryAudience;
  fields: StoryField[];
  /** ISO-8601, must be in the future (mandatory expiry). */
  expires_at: string;
}
export interface StoryWithdrawInput {
  kind: StoryWithdrawKind;
}

// ---- Response rows (projected; only fields the editor needs) ----

export interface StoryDraft {
  id: string;
  subject_alumni_id: string;
  headline: string;
  body: string;
  state: string;
  version: number;
}
export interface StoryClaimVerification {
  id: string;
  story_id: string;
  story_version: number;
  verified_at: string | null;
}
export interface StorySubjectAuthority {
  id: string;
  story_id: string;
  basis: StoryBasis | null;
  approved_fields: StoryField[];
  recorded_at: string | null;
  revoked_at: string | null;
}
export interface StoryPublication {
  id: string;
  story_id: string;
  audience: StoryAudience | null;
  fields: StoryField[];
  expires_at: string | null;
  published_at: string | null;
  withdrawn_at: string | null;
}
export interface StoryWithdrawal {
  id: string;
  kind: StoryWithdrawKind;
  publications_closed: number;
}

// ---- Intent ids ----

export function newStoryIntentId(): string {
  return crypto.randomUUID();
}

function idempotent(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

// ---- Projections ----

type Row = Record<string, unknown>;
const asRow = (v: unknown): Row => (typeof v === 'object' && v !== null ? (v as Row) : {});
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function fieldList(v: unknown): StoryField[] {
  if (!Array.isArray(v)) return [];
  return v.filter((f): f is StoryField => (STORY_FIELDS as readonly string[]).includes(f as string));
}

function audience(v: unknown): StoryAudience | null {
  return (STORY_AUDIENCES as readonly string[]).includes(v as string) ? (v as StoryAudience) : null;
}

function required(id: string | null, what: string): string {
  if (!id) throw new Error(`Malformed ${what} response`);
  return id;
}

export function toStoryDraft(data: unknown, input: StoryDraftInput): StoryDraft {
  const r = asRow(data);
  return {
    id: required(str(r.id), 'story'),
    subject_alumni_id: str(r.subject_alumni_id) ?? input.subject_alumni_id,
    headline: str(r.headline) ?? input.headline,
    body: str(r.body) ?? input.body,
    state: str(r.state) ?? 'DRAFT',
    version: num(r.version) ?? 1,
  };
}

export function toClaim(data: unknown): StoryClaimVerification {
  const r = asRow(data);
  return {
    id: required(str(r.id), 'claim verification'),
    story_id: str(r.story_id) ?? '',
    // Without a version the claim cannot be shown as current (deny by default).
    story_version: num(r.story_version) ?? -1,
    verified_at: str(r.verified_at),
  };
}

export function toAuthority(data: unknown): StorySubjectAuthority {
  const r = asRow(data);
  const basis = r.basis === 'SUBJECT_CONSENT' || r.basis === 'LAWFUL_BASIS' ? r.basis : null;
  return {
    id: required(str(r.id), 'subject authority'),
    story_id: str(r.story_id) ?? '',
    basis,
    approved_fields: fieldList(r.approved_fields),
    recorded_at: str(r.recorded_at),
    // A missing key is treated as unrevoked only when the server sent null.
    revoked_at: r.revoked_at === null ? null : (str(r.revoked_at) ?? 'unknown'),
  };
}

export function toPublication(data: unknown): StoryPublication {
  const r = asRow(data);
  return {
    id: required(str(r.id), 'publication'),
    story_id: str(r.story_id) ?? '',
    audience: audience(r.audience),
    fields: fieldList(r.fields),
    expires_at: str(r.expires_at),
    published_at: str(r.published_at),
    withdrawn_at: str(r.withdrawn_at),
  };
}

export function toWithdrawal(data: unknown, input: StoryWithdrawInput): StoryWithdrawal {
  const r = asRow(data);
  const kind = r.kind === 'WITHDRAWN' || r.kind === 'CORRECTED' ? r.kind : input.kind;
  return {
    id: required(str(r.id), 'withdrawal'),
    kind,
    publications_closed: num(r.publications_closed) ?? 0,
  };
}

// ---- Calls ----

const BASE = '/alumni/success-stories';
const storyPath = (id: string, tail: string) => `${BASE}/${encodeURIComponent(id)}/${tail}`;

export async function createStoryDraft(input: StoryDraftInput, intentId: string): Promise<StoryDraft> {
  const { data } = await backendApi.post<Row>(BASE, { ...input, intent_id: intentId }, idempotent(intentId));
  return toStoryDraft(data, input);
}

export async function recordClaimVerification(
  storyId: string,
  input: StoryClaimInput,
  intentId: string,
): Promise<StoryClaimVerification> {
  const { data } = await backendApi.post<Row>(
    storyPath(storyId, 'claim-verifications'),
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  return toClaim(data);
}

export async function recordSubjectAuthority(
  storyId: string,
  input: StorySubjectAuthorityInput,
  intentId: string,
): Promise<StorySubjectAuthority> {
  const { data } = await backendApi.post<Row>(
    storyPath(storyId, 'subject-authorities'),
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  return toAuthority(data);
}

export async function publishStory(
  storyId: string,
  input: StoryPublishInput,
  intentId: string,
): Promise<StoryPublication> {
  const { data } = await backendApi.post<Row>(
    storyPath(storyId, 'publications'),
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  return toPublication(data);
}

export async function withdrawStory(
  storyId: string,
  input: StoryWithdrawInput,
  intentId: string,
): Promise<StoryWithdrawal> {
  const { data } = await backendApi.post<Row>(
    storyPath(storyId, 'withdraw'),
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  return toWithdrawal(data, input);
}
