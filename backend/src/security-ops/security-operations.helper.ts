import { isImpersonatedRequest } from '../common/request-identity';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';

/**
 * Shared scope, replay, audit and denial helpers for feature 33
 * (BPA-SECURITY-OPERATIONS). Services never re-implement these.
 *
 * Scope is ALWAYS tenant plus one ADR-006 leaf school, both server-derived from
 * the caller's own profile, or (PROVISIONAL) their one security grant school -
 * never from a client field. A caller with no leaf
 * school (for example a group-root principal with no school row) cannot act on
 * a school-scoped security record: there is no "all schools" default.
 */
export interface SecurityActor {
  userId: string;
  tenantId: string;
  schoolId: string;
}

type ProfileReader = Pick<PrismaService, 'profiles'>;

export async function resolveSecurityActor(
  prisma: ProfileReader,
  user:
    | {
        sub?: string;
        tenant_id?: string;
        actorSub?: string;
        impersonationSessionId?: string;
        securitySchoolId?: string;
      }
    | undefined,
  /** Where the school comes from when the profile names none. */
  grantSchool?: (
    tenantId: string,
    userId: string,
    chosen?: string,
  ) => Promise<string | null>,
): Promise<SecurityActor> {
  const userId = user?.sub;
  if (!userId || isImpersonatedRequest({ user })) throw schoolScopeRequired();
  const profile = await prisma.profiles.findFirst({
    where: { id: userId },
    select: { tenant_id: true, organization_id: true },
  });
  const tenantId = profile?.tenant_id ?? null;
  if (!tenantId) throw schoolScopeRequired();
  if (user?.tenant_id && user.tenant_id !== tenantId) {
    throw schoolScopeRequired();
  }
  // AC-SCHOOL-PICK: a named school counts only when the resolver owns it.
  const chosen = user?.securitySchoolId;
  const schoolId =
    chosen === undefined
      ? (profile?.organization_id ??
        (await grantSchool?.(tenantId, userId)) ??
        null)
      : ((await grantSchool?.(tenantId, userId, chosen)) ?? null);
  if (!schoolId) throw schoolScopeRequired();
  return { userId, tenantId, schoolId };
}

/** Is `principalId` a member of the actor's own leaf school (same tenant)? */
export async function principalInSchool(
  prisma: ProfileReader,
  actor: Pick<SecurityActor, 'tenantId' | 'schoolId'>,
  principalId: string,
): Promise<boolean> {
  const row = await prisma.profiles.findFirst({
    where: {
      id: principalId,
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
    },
    select: { id: true },
  });
  return row !== null;
}

function schoolScopeRequired(): DomainException {
  return new DomainException(
    ErrorCode.SECURITY_SCHOOL_SCOPE_REQUIRED,
    'A leaf-school scope is required for security operations',
  );
}

/**
 * Non-disclosing answer for another school's or tenant's record, a missing
 * record and an ended actor alike: existence is never confirmed.
 */
export function securityRecordNotFound(): DomainException {
  return new DomainException(
    ErrorCode.SECURITY_RECORD_NOT_FOUND,
    'Security record not found',
  );
}

/** Digest of the effect-defining body of an intent (actor and scope bound). */
export function securityIntentDigest(
  operation: string,
  actor: SecurityActor,
  body: unknown,
): string {
  return idempotencyFingerprint(`brightpath-security-ops-v1:${operation}`, {
    tenant: actor.tenantId,
    school: actor.schoolId,
    actor: actor.userId,
    body,
  });
}

/** Same intent id, different request: the shared idempotency refusal. */
export function assertSameIntent(
  storedDigest: string | null | undefined,
  digest: string,
): void {
  if (storedDigest && storedDigest !== digest) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent id was already used for a different request',
    );
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2002';
}

export type SecurityAuditResource =
  | 'SecurityVisitorEntry'
  | 'SecurityRoundObservation'
  | 'SecurityRoundAssignment'
  | 'SecurityIncident'
  | 'SecurityIncidentActor'
  | 'SecurityIncidentEvidence'
  | 'FacilityWorkOrderType'
  | 'FacilitySafetyDecision'
  | 'FacilityWorkOrder';

/**
 * In-transaction audit (Observability "written in the same transaction as the
 * effect"). Only opaque ids, operation names and flags are recorded: never
 * visitor names, incident text or checkpoint labels.
 */
export async function auditSecurityOperation(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  actor: SecurityActor | { tenantId: string; schoolId: string; userId: null },
  entry: {
    action: string;
    resourceType: SecurityAuditResource;
    resourceId: string;
    changes?: Record<string, string | boolean | number>;
    status?: 'success' | 'denied';
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId,
      school_id: actor.schoolId,
      changes: entry.changes ?? {},
      status: entry.status ?? 'success',
    },
  });
}

/** Keyset page bounds: default 25, at most 100 (API_DESIGN_SPEC). */
export function securityPageLimit(limit?: number): number {
  if (!limit || !Number.isInteger(limit) || limit < 1) return 25;
  return Math.min(limit, 100);
}

/** Opaque keyset cursor over (created_at desc, id desc). */
export function encodeSecurityCursor(row: { created_at: Date; id: string }) {
  return Buffer.from(
    JSON.stringify([row.created_at.toISOString(), row.id]),
  ).toString('base64url');
}

export function decodeSecurityCursor(
  cursor?: string,
): { createdAt: Date; id: string } | null {
  if (!cursor) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    if (
      Array.isArray(parsed) &&
      typeof parsed[0] === 'string' &&
      typeof parsed[1] === 'string'
    ) {
      const createdAt = new Date(parsed[0]);
      if (!Number.isNaN(createdAt.getTime())) {
        return { createdAt, id: parsed[1] };
      }
    }
  } catch {
    // fall through to the typed refusal
  }
  throw new DomainException(
    ErrorCode.VALIDATION_FIELD_INVALID,
    'The cursor is not valid',
  );
}

/** Prisma WHERE fragment for "strictly after the cursor" in desc order. */
export function afterSecurityCursor(
  cursor: { createdAt: Date; id: string } | null,
) {
  if (!cursor) return {};
  return {
    OR: [
      { created_at: { lt: cursor.createdAt } },
      { created_at: cursor.createdAt, id: { lt: cursor.id } },
    ],
  };
}

export function securityPage<T extends { created_at: Date; id: string }>(
  rows: T[],
  limit: number,
) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const last = data[data.length - 1];
  return {
    data,
    has_more: hasMore,
    next_cursor: hasMore && last ? encodeSecurityCursor(last) : null,
  };
}
