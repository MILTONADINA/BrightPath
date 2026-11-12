import { createHash } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Shared kernel of feature 67 (BPB-LMS-DISCUSSION-UNLOCKING): the caller
 * context, typed refusals, request digests and the server-side text check.
 * Every refusal is a DomainException whose message carries no protected
 * identifier and no content (SC-006).
 */

/** The authenticated caller plus the schools its route capability covers. */
export interface LmsDiscussionActor {
  tenantId: string;
  actorId: string;
  /** Schools in which the route capability is held (set by the guard). */
  organizationIds: readonly string[];
}

/** Recommended defaults from the spec's API Requirements (OPEN, LB-07). */
export const LMS_TOPIC_BODY_MAX = 20000;
export const LMS_REPLY_BODY_MAX = 5000;
export const LMS_TOPIC_TITLE_MAX = 500;
export const LMS_REASON_MAX = 500;
export const LMS_EVIDENCE_REF_MAX = 200;
export const LMS_SAFEGUARDING_NOTE_MAX = 5000;
export const LMS_LINKS_MAX = 20;
export const LMS_PAGE_MAX = 100;
export const LMS_PAGE_DEFAULT = 25;

export function lmsNotFound(): never {
  throw new DomainException(
    ErrorCode.LMS_DISCUSSION_NOT_FOUND,
    'The discussion resource was not found.',
  );
}

export function lmsAudienceDenied(): never {
  throw new DomainException(
    ErrorCode.LMS_DISCUSSION_AUDIENCE_DENIED,
    'The caller is not in the current audience of this discussion.',
  );
}

export function lmsStaleVersion(): never {
  throw new DomainException(
    ErrorCode.LMS_MODERATION_STALE_VERSION,
    'The base version is no longer current.',
  );
}

export function lmsThreadLocked(): never {
  throw new DomainException(
    ErrorCode.LMS_DISCUSSION_THREAD_LOCKED,
    'The thread is locked.',
  );
}

export function lmsPolicyNotConfigured(): never {
  throw new DomainException(
    ErrorCode.LMS_DISCUSSION_POLICY_NOT_CONFIGURED,
    'The school has not supplied a signed policy value for this operation.',
  );
}

export function lmsInvalidTarget(): never {
  throw new DomainException(
    ErrorCode.LMS_MODERATION_INVALID_TARGET,
    'The operation does not apply to this target.',
  );
}

/** The resource's school must be one the route capability covers; else 404. */
export function assertLmsSchoolInScope(
  actor: LmsDiscussionActor,
  organizationId: string | null,
): string {
  if (!organizationId || !actor.organizationIds.includes(organizationId)) {
    lmsNotFound();
  }
  return organizationId;
}

/** Stable digest of a request body, bound to its operation. */
export function lmsRequestDigest(operation: string, body: unknown): string {
  return createHash('sha256')
    .update(operation)
    .update('\u0000')
    .update(stableJson(body))
    .digest('hex');
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
}

const MARKUP = /<\s*\/?\s*[a-z!?]/i;
const EVENT_ATTR = /\bon[a-z]+\s*=/i;
const SCRIPT_URL = /\b(?:javascript|vbscript|data)\s*:/i;
const LINK = /\bhttps?:\/\/\S+/gi;

/**
 * Server-side text check for topic, reply and correction bodies. Until the
 * allowlisted rich-text node schema owned by feature 68 exists, bodies are
 * plain text: any markup, event-handler attribute, script/data URL or more
 * than LMS_LINKS_MAX links is rejected with 400 and never stored.
 */
export function assertLmsSafeText(text: string): string {
  const links = text.match(LINK)?.length ?? 0;
  if (
    MARKUP.test(text) ||
    EVENT_ATTR.test(text) ||
    SCRIPT_URL.test(text) ||
    links > LMS_LINKS_MAX
  ) {
    throw new DomainException(
      ErrorCode.LMS_DISCUSSION_CONTENT_REJECTED,
      'The text contains markup, a script link or too many links.',
    );
  }
  return text;
}

/** Bounded keyset page size: default 25, never more than 100. */
export function lmsPageSize(limit: number | undefined): number {
  if (!limit || limit < 1) return LMS_PAGE_DEFAULT;
  return Math.min(limit, LMS_PAGE_MAX);
}

/** The feature-67 caller, after LmsDiscussionCapabilityGuard has run. */
export function lmsDiscussionActor(req: RoleScopedRequest): LmsDiscussionActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
    organizationIds: req.organizationScope?.organizationIds ?? [],
  };
}
