import { createHash } from 'crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditService } from '../../audit/audit.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../../common/organization-scope.helper';
import type {
  WorkLeaveCapability,
  WorkLeaveGrantPort,
} from '../../common/capabilities/work-and-leave.capabilities';
import { refusalFact } from '../../common/graph-work-and-leave-policy-helper';

/**
 * Shared access rules for BPA-WORK-AND-LEAVE operations.
 *
 * - Capability, never role label: {@link requireGrant}.
 * - Tenant AND leaf-school predicate on every staff lookup (service_role
 *   bypasses RLS): {@link findStaffInScope} answers 404 for another tenant's or
 *   another leaf's staff without disclosing existence.
 * - Self-service derives the caller's staff row from the principal:
 *   {@link findSelfStaff}.
 * - Body `intent_id` replay: {@link requestDigest} / {@link assertSameDigest}.
 */

export interface WorkLeaveActor {
  tenantId: string;
  actorUserId: string;
  /** A support session is lent no grant. */
  impersonated?: boolean;
  /** The school the session acts in (null: none); grants narrow to it. */
  actingSchoolId?: string | null;
}

/** What a governed caller adds inside the writing transaction, after the lock.
 * Given, a repeat is known from its intent store and never from the state. */
export interface LeaveHooks {
  underLock: (tx: Prisma.TransactionClient) => Promise<void>;
  /** The balance a decision is checked against, in place of the ledger sum. */
  available?: (tx: Prisma.TransactionClient) => Promise<Prisma.Decimal>;
}

export interface WorkLeaveDeps {
  prisma: PrismaService;
  audit: AuditService;
  grants: WorkLeaveGrantPort;
}

export interface ScopedStaff {
  id: string;
  organization_id: string;
  user_id: string;
}

/** Throw the registered domain error for a WORK_LEAVE.* code string. */
export function workLeaveError(
  code: string,
  message?: string,
): DomainException {
  const known = (Object.values(ErrorCode) as string[]).includes(code)
    ? (code as ErrorCode)
    : ErrorCode.OPERATION_NOT_PERMITTED;
  return new DomainException(known, message ?? code);
}

export function notFound(): DomainException {
  return new DomainException(ErrorCode.WORK_LEAVE_NOT_FOUND, 'Not found');
}

/** Audit a refusal by operation and code only (no ids, no payload). */
export async function auditRefusal(
  deps: Pick<WorkLeaveDeps, 'audit'>,
  actor: WorkLeaveActor,
  operation: string,
  code: string,
): Promise<void> {
  const fact = refusalFact(operation, code);
  await deps.audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.actorUserId,
      action: 'CREATE',
      resourceType: `work_leave_refusal:${fact.operation}:${fact.code}`,
    },
    { failClosed: true },
  );
}

/** Audit then throw. */
export async function refuse(
  deps: Pick<WorkLeaveDeps, 'audit'>,
  actor: WorkLeaveActor,
  operation: string,
  code: string,
): Promise<never> {
  await auditRefusal(deps, actor, operation, code);
  throw workLeaveError(code);
}

/** The live grant, narrowed to the acting school; null when there is none. */
export async function liveGrantScope(
  deps: Pick<WorkLeaveDeps, 'grants'>,
  actor: WorkLeaveActor,
  capability: WorkLeaveCapability,
  tx?: Prisma.TransactionClient,
): Promise<ActorOrganizationScope | null> {
  if (actor.impersonated) return null;
  const scope = await deps.grants.scopeFor(
    actor.tenantId,
    actor.actorUserId,
    capability,
    ...(tx ? ([tx] as const) : []),
  );
  if (!scope) return null;
  const acting = actor.actingSchoolId;
  const organizationIds =
    acting === undefined
      ? scope.organizationIds
      : acting !== null && scopeCoversOrganization(scope, acting)
        ? [acting]
        : [];
  const tenantWide = scope.tenantWide && acting === undefined;
  return tenantWide || organizationIds.length
    ? { tenantWide, organizationIds }
    : null;
}

/** Resolve the schools in which the caller holds `capability`, or refuse 403. */
export async function requireGrant(
  deps: WorkLeaveDeps,
  actor: WorkLeaveActor,
  capability: WorkLeaveCapability,
): Promise<ActorOrganizationScope> {
  const scope = await liveGrantScope(deps, actor, capability);
  if (!scope) {
    return refuse(
      deps,
      actor,
      capability,
      ErrorCode.WORK_LEAVE_CAPABILITY_NOT_GRANTED,
    );
  }
  return scope;
}

/** Under the writing lock: the grant must still cover the record's school. */
export async function assertStillGranted(
  deps: Pick<WorkLeaveDeps, 'grants'>,
  actor: WorkLeaveActor,
  capability: WorkLeaveCapability,
  organizationId: string,
  tx: Prisma.TransactionClient,
): Promise<void> {
  const scope = await liveGrantScope(deps, actor, capability, tx);
  if (!scope || !scopeCoversOrganization(scope, organizationId))
    throw workLeaveError(ErrorCode.WORK_LEAVE_CAPABILITY_NOT_GRANTED);
}

/** Throw 404 unless the scope covers the record's leaf school. */
export function assertRecordInScope(
  scope: ActorOrganizationScope,
  organizationId: string,
): void {
  if (!scopeCoversOrganization(scope, organizationId)) throw notFound();
}

const STAFF_SELECT = {
  id: true,
  organization_id: true,
  user_id: true,
} as const;

/** Staff row by id under tenant + leaf scope; 404 otherwise. */
export async function findStaffInScope(
  prisma: Pick<PrismaService, 'staff'> | Prisma.TransactionClient,
  tenantId: string,
  staffId: string,
  scope: ActorOrganizationScope,
): Promise<ScopedStaff> {
  const scoped = requiredOrganizationRecordScopeWhere(scope);
  const row = await prisma.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      deleted_at: null,
      ...(Object.keys(scoped).length > 0 ? { AND: [scoped] } : {}),
    },
    select: STAFF_SELECT,
  });
  if (!row) throw notFound();
  return row;
}

/** The caller's own staff row (self-service); 404 when the caller is not staff. */
export async function findSelfStaff(
  prisma: Pick<PrismaService, 'staff'> | Prisma.TransactionClient,
  actor: WorkLeaveActor,
): Promise<ScopedStaff> {
  const row = await prisma.staff.findFirst({
    where: {
      tenant_id: actor.tenantId,
      user_id: actor.actorUserId,
      deleted_at: null,
    },
    select: STAFF_SELECT,
  });
  if (!row) throw notFound();
  return row;
}

/** Stable digest of a request body for intent replay comparison. */
export function requestDigest(body: unknown): string {
  return createHash('sha256').update(canonical(body)).digest('hex');
}

function canonical(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value instanceof Date) return value.toISOString();
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = sortKeys((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

/** Same intent with a different body is the shared idempotency conflict. */
export function assertSameDigest(stored: string, incoming: string): void {
  if (stored !== incoming) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'intent_id was already used with a different request',
    });
  }
}

/** Postgres unique_violation surfaced by Prisma as P2002. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** `YYYY-MM-DD` school-local calendar day as a @db.Date value. */
export function toDateOnly(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function dateOnlyString(value: Date | string): string {
  return typeof value === 'string'
    ? value.slice(0, 10)
    : value.toISOString().slice(0, 10);
}

/** Keyset page bound shared by list reads (<= 100). */
export function pageSize(limit: number | undefined): number {
  const n = limit ?? 25;
  return Math.min(Math.max(n, 1), 100);
}
