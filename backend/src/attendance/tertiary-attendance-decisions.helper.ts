import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import type { TertiaryAttendanceCapability } from '../common/capabilities/tertiary-attendance-decisions.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { attendanceSchoolScope } from './attendance-configured-session-read.helper';
import { ATTENDANCE_WRITE_ROLES } from './attendance-access';
import { canonicalJson, isUniqueViolation } from './attendance-intent.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/**
 * Shared plumbing of feature 86 (tertiary attendance decisions): actor and
 * school-leaf resolution, deny-by-default capability grants, intent replay,
 * audit and the pending-schema boundary. Every query here carries tenant_id
 * AND the ADR-006 leaf organization_id (Prisma is service_role: no RLS).
 */

export const TERTIARY_ATTENDANCE_FEATURE = 'Tertiary attendance decisions';
export const TERTIARY_ATTENDANCE_MIGRATION =
  '20261110124406_86_tertiary_attendance_decisions.sql';

/**
 * Who may REACH a feature-86 route. Reaching a route grants nothing: every
 * operation additionally requires a current capability grant row.
 */
export const TERTIARY_ATTENDANCE_ROUTE_ROLES: AppRole[] = [
  ...ATTENDANCE_WRITE_ROLES,
  APP_ROLES.REGISTRAR,
  APP_ROLES.DEAN,
];

/** The verified acting user, their tenant and the one school leaf they act in. */
export interface TertiaryActor {
  tenantId: string;
  userId: string;
  organizationId: string;
}

type TertiaryRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
  organizationScope?: ActorOrganizationScope;
};

/** Resolve the actor from the verified session; never from the client body. */
export async function resolveTertiaryActor(
  prisma: PrismaService,
  req: TertiaryRequest,
): Promise<TertiaryActor> {
  const tenantId = requestTenantId(req);
  const userId = requestActorId(req);
  const organizationId = await attendanceSchoolScope(
    prisma,
    userId,
    tenantId,
    requestRoleScope(req),
  );
  return { tenantId, userId, organizationId };
}

/** Run a feature-86 database operation, 503 (named migration) when unapplied. */
export function withTertiarySchema<T>(run: () => Promise<T>): Promise<T> {
  return requireAppliedSchema(
    TERTIARY_ATTENDANCE_FEATURE,
    TERTIARY_ATTENDANCE_MIGRATION,
    run,
  );
}

type GrantReader = Pick<PrismaService, 'tertiary_attendance_capability_grants'>;

/** True only for a current, unexpired, unrevoked grant in the actor's leaf. */
export async function holdsTertiaryCapability(
  prisma: GrantReader,
  actor: TertiaryActor,
  capability: TertiaryAttendanceCapability,
  now: Date,
): Promise<boolean> {
  const grant = await prisma.tertiary_attendance_capability_grants.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      user_id: actor.userId,
      capability,
      revoked_at: null,
      OR: [{ expires_at: null }, { expires_at: { gt: now } }],
    },
    select: { id: true },
  });
  return grant !== null;
}

/** 403 for a mutation the actor holds no grant for (reveals no resource). */
export async function requireTertiaryCapability(
  prisma: GrantReader,
  actor: TertiaryActor,
  capability: TertiaryAttendanceCapability,
  now: Date,
): Promise<void> {
  if (!(await holdsTertiaryCapability(prisma, actor, capability, now))) {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED,
      'This operation needs a separately granted capability; a role title is not enough',
      { capability },
    );
  }
}

/** 404 opacity for a resource read the actor holds no grant for. */
export async function requireTertiaryCapabilityOpaque(
  prisma: GrantReader,
  actor: TertiaryActor,
  capability: TertiaryAttendanceCapability,
  now: Date,
): Promise<void> {
  if (!(await holdsTertiaryCapability(prisma, actor, capability, now))) {
    throw tertiaryNotFound();
  }
}

export function tertiaryNotFound(): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_NOT_FOUND,
    'Not found',
  );
}

export function tertiaryPolicyMissing(subject: string): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_POLICY_MISSING,
    `No approved ${subject} policy applies; nothing was created`,
  );
}

export function tertiaryStateConflict(message: string): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_STATE_CONFLICT,
    message,
  );
}

/** Semantic digest of a request body: canonical JSON, sha256. */
export function tertiaryRequestDigest(body: unknown): string {
  return createHash('sha256').update(canonicalJson(body)).digest('hex');
}

/**
 * Replay an intent: same digest returns the stored row, a different digest is
 * IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST in this feature's code.
 */
export function replayOrConflict<T extends { request_digest: string }>(
  stored: T | null,
  digest: string,
): T | null {
  if (!stored) return null;
  if (stored.request_digest !== digest) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent_id was already used with a different request',
    );
  }
  return stored;
}

/** Map a unique-key race on create to a state conflict, rethrow anything else. */
export function rethrowTertiaryUnique(error: unknown, message: string): never {
  if (isUniqueViolation(error)) throw tertiaryStateConflict(message);
  throw error;
}

/** In-transaction audit row for an official tertiary record. */
export async function auditTertiary(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  actor: TertiaryActor,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Prisma.InputJsonObject,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      school_id: actor.organizationId,
      user_id: actor.userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes,
      status: 'success',
    },
  });
}

/** Keyset page: `limit + 1` probe rows trimmed to one page plus the next cursor. */
export function tertiaryPage<T extends { id: string }>(
  probed: T[],
  limit: number,
): {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
} {
  const hasMore = probed.length > limit;
  const data = hasMore ? probed.slice(0, limit) : probed;
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    },
  };
}

/** Prisma keyset arguments for a cursor id (scope stays in the caller's where). */
export function tertiaryCursorArgs(limit: number, cursor?: string) {
  return {
    take: limit + 1,
    ...callerCursorArgs(cursor),
    orderBy: [{ created_at: 'desc' as const }, { id: 'desc' as const }],
  };
}
