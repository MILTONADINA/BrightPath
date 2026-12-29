import { createHash } from 'crypto';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type {
  AlumniOecCapability,
  AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import type {
  AlumniOecSignal,
  Verdict,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';

/**
 * Feature 48 shared operation plumbing: the resolved actor, refusal with an
 * audited code (never the person's identifier), intent replay and the
 * request digest. Every operation helper takes `AlumniOecDeps` and an actor
 * that already carries tenant, leaf school and exact capabilities.
 */

export interface AlumniOecDeps {
  prisma: PrismaService;
  audit: AuditService;
}

/** Who a refusal is attributed to; userId is null only for server jobs. */
export interface AlumniOecRefusalActor {
  tenantId: string;
  organizationId: string;
  userId: string | null;
}

export interface AlumniOecActor {
  tenantId: string;
  organizationId: string;
  userId: string;
  capabilities: ReadonlySet<AlumniOecCapability>;
}

const NEUTRAL_MESSAGE: Partial<Record<ErrorCode, string>> = {
  [ErrorCode.ALUMNI_INVITATION_EXPIRED]:
    'This invitation can no longer be used. Ask the school to send a new one.',
  [ErrorCode.ALUMNI_INVITATION_REPLAYED]:
    'This invitation can no longer be used. Ask the school to send a new one.',
  [ErrorCode.ALUMNI_CONTRIBUTION_ACTOR_CONFLICTED]:
    'Another reviewer must accept this offer.',
};

export function domainError(code: ErrorCode): DomainException {
  return new DomainException(
    code,
    NEUTRAL_MESSAGE[code] ?? 'The operation was refused.',
  );
}

/** Cross-scope and unknown records answer the same 404. */
export function notFound(): DomainException {
  return domainError(ErrorCode.RESOURCE_NOT_FOUND);
}

/**
 * Audit a refusal by code, operation and signal only, then throw. The audit is
 * fail-closed: an unrecorded denial is not acknowledged.
 */
export async function refuse(
  deps: AlumniOecDeps,
  actor: AlumniOecRefusalActor,
  operation: string,
  verdict: { code: ErrorCode; signal?: AlumniOecSignal },
): Promise<never> {
  await deps.audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'CREATE',
      resourceType: `alumni_oec_refusal:${operation}`,
      schoolId: actor.organizationId,
      changes: { code: verdict.code, signal: verdict.signal ?? null },
    },
    { failClosed: true },
  );
  throw domainError(verdict.code);
}

/** Throw the verdict's refusal (audited) unless it allows. */
export async function enforce<T>(
  deps: AlumniOecDeps,
  actor: AlumniOecRefusalActor,
  operation: string,
  verdict: Verdict<T>,
): Promise<void> {
  if (!verdict.ok) await refuse(deps, actor, operation, verdict);
}

/** Stable sha-256 digest of a request body (keys sorted, bigint as string). */
export function requestDigest(value: unknown): string {
  const normalise = (v: unknown): unknown => {
    if (typeof v === 'bigint') return v.toString();
    if (Array.isArray(v)) return v.map(normalise);
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      return Object.fromEntries(
        Object.keys(v as Record<string, unknown>)
          .sort()
          .map((k) => [k, normalise((v as Record<string, unknown>)[k])]),
      );
    }
    return v;
  };
  return createHash('sha256')
    .update(JSON.stringify(normalise(value)))
    .digest('hex');
}

/**
 * Idempotent intent: the same intent with the same request returns the
 * committed record; the same intent with a different request is refused.
 */
export function replayOrConflict<T>(
  existing: T | null,
  sameRequest: (row: T) => boolean,
): T | null {
  if (!existing) return null;
  if (!sameRequest(existing)) throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
  return existing;
}

export function principalId(req: RoleScopedRequest): string {
  const id = req.user?.sub ?? req.user?.userId;
  if (!id) throw domainError(ErrorCode.AUTH_TOKEN_INVALID);
  return id;
}

/**
 * Resolve a staff actor for one leaf school. A school outside the caller's
 * role scope answers 404 (no cross-scope existence leak). Capabilities come
 * only from the grant resolver; role labels never grant one.
 */
export async function resolveStaffActor(
  req: RoleScopedRequest,
  organizationId: string,
  grants: AlumniOecGrantResolver,
): Promise<AlumniOecActor> {
  const tenantId = req.user?.tenant_id;
  if (!tenantId) throw domainError(ErrorCode.AUTH_TENANT_MISMATCH);
  const userId = principalId(req);
  // `sub` is the impersonated person; their grants are never read.
  if (isImpersonatedRequest(req))
    throw domainError(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  const scope = req.organizationScope;
  if (!scope || !scopeCoversOrganization(scope, organizationId))
    throw notFound();
  const capabilities = await grants.capabilitiesFor({
    tenantId,
    organizationId,
    userId,
  });
  return { tenantId, organizationId, userId, capabilities };
}

/**
 * FR-002 / FR-011 / FR-014 and O-48-6: a legacy writer that the feature-48
 * flow replaces answers the single registered disabled-operation response
 * before any domain read; it is never left reachable beside the new path.
 */
export function legacyRouteDisabled(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not available.',
  );
}
