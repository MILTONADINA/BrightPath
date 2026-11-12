/**
 * Feature 83 - shared scope and audit plumbing for the privacy-rights
 * services. Tenant comes only from the verified principal; the school leaf
 * comes from the route-authorizing role rows (ADR-006), never from a body.
 */
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';

export interface PrivacyActor {
  readonly tenantId: string;
  readonly userId: string;
  readonly scope: ActorOrganizationScope;
}

/** The school a new case is filed under: one leaf, or tenant level. */
export function filingOrganization(
  actor: PrivacyActor,
  requested: string | undefined,
): string | null {
  if (requested === undefined) {
    if (actor.scope.tenantWide) return null;
    if (actor.scope.organizationIds.length === 1) {
      return actor.scope.organizationIds[0];
    }
    throw notFound();
  }
  if (!scopeCoversOrganization(actor.scope, requested)) throw notFound();
  return requested;
}

/**
 * Tenant plus school predicate for every case read (service_role bypasses
 * RLS). A school-scoped handler sees only its own schools: a NULL
 * organization_id (tenant-level case) is never a wildcard, so only a
 * tenant-wide handler reaches it.
 */
export function caseScopeWhere(
  actor: PrivacyActor,
): Prisma.rights_casesWhereInput {
  return {
    tenant_id: actor.tenantId,
    ...(requiredOrganizationRecordScopeWhere(
      actor.scope,
    ) as Prisma.rights_casesWhereInput),
  };
}

export function restrictionScopeWhere(
  actor: PrivacyActor,
): Prisma.processing_restrictionsWhereInput {
  return {
    tenant_id: actor.tenantId,
    ...(requiredOrganizationRecordScopeWhere(
      actor.scope,
    ) as Prisma.processing_restrictionsWhereInput),
  };
}

/**
 * The single non-disclosing refusal: absent, cross-tenant, out-of-scope and
 * unauthorised subjects all produce this (INV-AUTHZ-025).
 */
export function notFound(): DomainException {
  return new DomainException(
    ErrorCode.RIGHTS_SUBJECT_UNRESOLVED,
    'No matching rights case or subject was found',
  );
}

/** The case row the fulfilment paths need, inside the caller scope or 404. */
export async function loadScopedCase(
  tx: Prisma.TransactionClient,
  actor: PrivacyActor,
  caseId: string,
) {
  const row = await tx.rights_cases.findFirst({
    where: { id: caseId, ...caseScopeWhere(actor) },
    select: {
      id: true,
      status: true,
      case_type: true,
      decision: true,
      version: true,
    },
  });
  if (!row) throw notFound();
  return row;
}

export function staleVersion(): DomainException {
  return new DomainException(
    ErrorCode.RIGHTS_CASE_VERSION_STALE,
    'The rights case changed since it was read; reload and retry',
  );
}

/** Audit row written inside the same transaction as the mutation. */
export async function auditPrivacy(
  tx: Prisma.TransactionClient,
  actor: PrivacyActor,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, string | number | boolean | null>,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes,
      status: 'success',
    },
  });
}

/** Same intent_id, different request: the shared idempotency conflict code. */
export function intentConflict(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent_id is already bound to a different request.',
  });
}

export function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
  );
}

/** Clamp a list limit to the platform bound (default 25, at most 100). */
export function pageLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return 25;
  return Math.min(Math.max(Math.trunc(limit), 1), 100);
}
