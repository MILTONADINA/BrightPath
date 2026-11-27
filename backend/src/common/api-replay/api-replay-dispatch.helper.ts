/**
 * BPB-API-REPLAY FR-010 / FR-011 / US-56.5 (server side) — binding a declared
 * route's request to the intent primitive.
 *
 * Every field is server-derived except the client-minted Idempotency-Key and
 * body intent_id (open question 3 default: client-minted UUID). The tenant
 * comes only from the validated JWT; the school only from the route-authorizing
 * role rows. Anything that cannot be bound is refused before any write (deny by
 * default): a missing key, a missing or malformed intent_id, no tenant, or a
 * school-scoped operation whose caller does not resolve to exactly one school.
 */
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { idempotencyFingerprint } from '../idempotency-fingerprint.helper';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import {
  apiReplayPolicyForBody,
  apiReplayPolicyForParams,
  type ApiReplayBodyPolicyDeclaration,
  type ApiReplayParamPolicyDeclaration,
  type ApiReplayPolicyDeclaration,
} from './api-replay-policy.decorator';

/** Any of the three declaration forms a route may carry. */
export type ApiReplayAnyDeclaration =
  | ApiReplayPolicyDeclaration
  | ApiReplayParamPolicyDeclaration
  | ApiReplayBodyPolicyDeclaration;
import type {
  ApiReplayIntentBinding,
  ApiReplayTx,
} from './api-replay-intent-transaction.helper';

/** Injection token for the admitted replay window/retention configuration. */
export const API_REPLAY_CONFIG = Symbol('API_REPLAY_CONFIG');

/**
 * Bound for a declared base-version field the request does not carry: the
 * client asserts there is no prior version (a create). The effect still runs
 * its own version check, so this marker never bypasses a conflict.
 */
export const API_REPLAY_BASE_ABSENT = 'ABSENT';

/** Response header flagging a replay of a completed intent (API Requirements). */
export const API_REPLAY_RESPONSE_HEADER = 'Idempotent-Replay';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const KEY_RE = /^[\x21-\x7e]{1,255}$/;

/** What the dispatch interceptor records on the request for later layers. */
export interface ApiReplayRequestMark {
  readonly catalogueOperationId: string;
  readonly intentId: string;
}

export type ApiReplayRequest = RoleScopedRequest & {
  apiReplayIntent?: ApiReplayRequestMark;
  /**
   * The intent transaction. A declared route's handler MUST write its business
   * effect through this client so the reservation, the effect and the
   * completion record commit together (FR-004).
   */
  apiReplayTx?: ApiReplayTx;
};

function refuse(message: string): never {
  throw new DomainException(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED, message);
}

function headerValue(req: ApiReplayRequest, name: string): string | undefined {
  const raw = req.headers?.[name];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value.trim() !== ''
    ? value.trim()
    : undefined;
}

function bodyRecord(req: ApiReplayRequest): Record<string, unknown> {
  const body: unknown = req.body;
  return typeof body === 'object' && body !== null && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

/** The Idempotency-Key (legacy X-Idempotency-Key accepted); required. */
export function apiReplayIdempotencyKey(req: ApiReplayRequest): string {
  const key =
    headerValue(req, 'idempotency-key') ??
    headerValue(req, 'x-idempotency-key');
  if (!key || !KEY_RE.test(key)) {
    refuse('This operation requires an Idempotency-Key header');
  }
  return key;
}

export function apiReplayIntentId(req: ApiReplayRequest): string {
  const intentId = bodyRecord(req).intent_id;
  if (typeof intentId !== 'string' || !UUID_RE.test(intentId)) {
    refuse('This operation requires a client-minted intent_id (UUID)');
  }
  return intentId;
}

/** JWT-derived tenant; a conflicting resolved tenant is refused. */
export function apiReplayTenantId(req: ApiReplayRequest): string {
  const jwtTenant = req.user?.tenant_id;
  if (typeof jwtTenant !== 'string' || jwtTenant === '') {
    refuse('This operation requires a tenant-bound principal');
  }
  if (req.tenantId && req.tenantId !== jwtTenant) {
    refuse('The request tenant does not match the principal');
  }
  return jwtTenant;
}

/**
 * The leaf school predicate. A tenant-wide caller has no single server-derived
 * school, so a school-scoped declared route refuses it until the operation
 * catalogue (ADR-007) says how such a caller selects one (open question).
 */
export function apiReplayOrganizationId(
  req: ApiReplayRequest,
  policy: ApiReplayPolicyDeclaration,
): string | null {
  if (!policy.schoolScoped) return null;
  const scope = req.organizationScope;
  const ids = scope?.organizationIds ?? [];
  if (!scope || scope.tenantWide || ids.length !== 1) {
    refuse('This operation requires exactly one authorized school scope');
  }
  return ids[0];
}

export function apiReplayBaseVersions(
  req: ApiReplayRequest,
  policy?: Pick<ApiReplayPolicyDeclaration, 'baseVersionFields'>,
): Record<string, string | number> {
  const body = bodyRecord(req);
  const raw = body.base_versions;
  const out: Record<string, string | number> = {};
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === 'string' || typeof v === 'number') out[k] = v;
    }
  }
  for (const field of policy?.baseVersionFields ?? []) {
    const v = body[field];
    out[field] =
      typeof v === 'string' || typeof v === 'number'
        ? v
        : API_REPLAY_BASE_ABSENT;
  }
  return out;
}

/**
 * The declaration that governs THIS request. A fixed declaration applies as is;
 * a per-parameter declaration is selected by the path parameter value and a
 * per-body-field declaration by the body field value; a value the declaration
 * does not list is refused before any write (deny by default).
 */
export function apiReplayRequestPolicy(
  req: ApiReplayRequest,
  declared: ApiReplayAnyDeclaration,
): ApiReplayPolicyDeclaration {
  if (!('operations' in declared)) return declared;
  const policy =
    'field' in declared
      ? apiReplayPolicyForBody(declared, req.body as unknown)
      : apiReplayPolicyForParams(
          declared,
          req.params as Record<string, unknown> | undefined,
        );
  if (!policy) {
    refuse(
      'This operation has no declared replay contract and is not admitted',
    );
  }
  return policy;
}

/**
 * The versioned semantic digest binds the principal, the operation and every
 * effect input; transport metadata (headers, cookies, IP) is excluded.
 */
export function apiReplaySemanticDigest(
  req: ApiReplayRequest,
  policy: ApiReplayPolicyDeclaration,
): string {
  return idempotencyFingerprint(
    `brightpath-api-replay-v${policy.digestVersion}`,
    {
      operation: policy.catalogueOperationId,
      principal: req.user?.sub ?? null,
      body: req.body as unknown,
      query: req.query,
      params: req.params,
    },
  );
}

/** Builds the full intent binding or refuses before any write. */
export function apiReplayBinding(
  req: ApiReplayRequest,
  policy: ApiReplayPolicyDeclaration,
): ApiReplayIntentBinding {
  if (!req.user?.sub) refuse('This operation requires an authenticated actor');
  return {
    idempotencyKey: apiReplayIdempotencyKey(req),
    intentId: apiReplayIntentId(req),
    tenantId: apiReplayTenantId(req),
    organizationId: apiReplayOrganizationId(req, policy),
    semanticDigest: apiReplaySemanticDigest(req, policy),
    baseVersions: apiReplayBaseVersions(req, policy),
  };
}
