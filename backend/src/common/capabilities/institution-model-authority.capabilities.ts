import { createHash } from 'node:crypto';
import { Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import {
  type CapabilityHoldingClient,
  holdsCapability,
  schoolsWhereCapabilityHeld,
} from '../../auth/role-grants/school-capability-holding.helper';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { requestGrantPrincipalId, requestTenantId } from '../request-identity';

/**
 * Feature 62 (BPB-INSTITUTION-MODEL) separately authorized authorities:
 * network reporting (FR-009), staff-to-leaf assignment (FR-010),
 * communication composition and per-recipient dispatch (FR-011) and merchant
 * binding configuration (FR-013/FR-014).
 *
 * Each authority is its own operation. Holding one never implies another: a
 * group directory entry, a staff assignment or a payment initiation creates no
 * merchant authority, and composing is not dispatching. The ids below are the
 * proposed working ids; LB-09 assigns the final `catalogue_operation_id`.
 *
 * Each id is also a school capability (feature 62, ITEM44-ORG-AUTHORITIES):
 * a person holds it only through a named school grant, decided by the one
 * reader of feature 30 FR-072. A role label never creates authority.
 *
 * Scope (ADR-006): a grant counts only at the EXACT leaf school it names. A
 * group-root grant gives no operational leaf authority.
 */
export const INSTITUTION_AUTHORITY_OPERATIONS = {
  NETWORK_REPORT_READ: 'institution-model.network-report.read',
  STAFF_ASSIGNMENT_CREATE: 'institution-model.staff-assignment.create',
  STAFF_ASSIGNMENT_REVOKE: 'institution-model.staff-assignment.revoke',
  STAFF_ASSIGNMENT_READ: 'institution-model.staff-assignment.read',
  COMMUNICATION_COMPOSE: 'institution-model.communication.compose',
  COMMUNICATION_DISPATCH: 'institution-model.communication.dispatch',
  MERCHANT_BINDING_PROPOSE: 'institution-model.merchant-binding.propose',
  MERCHANT_BINDING_APPROVE: 'institution-model.merchant-binding.approve',
  MERCHANT_BINDING_REVOKE: 'institution-model.merchant-binding.revoke',
  MERCHANT_BINDING_READ: 'institution-model.merchant-binding.read',
} as const;

export type InstitutionAuthorityOperation =
  (typeof INSTITUTION_AUTHORITY_OPERATIONS)[keyof typeof INSTITUTION_AUTHORITY_OPERATIONS];

const OPS = INSTITUTION_AUTHORITY_OPERATIONS;

/**
 * FR-010: the operations a staff-to-leaf assignment may permit. An operation
 * outside this closed list cannot be assigned (the platform-wide assignable
 * catalogue is LB-09). Merchant operations are deliberately absent: a staff
 * assignment never creates merchant authority (FR-013).
 */
export const ASSIGNABLE_OPERATIONS = [
  OPS.COMMUNICATION_COMPOSE,
  OPS.COMMUNICATION_DISPATCH,
] as const;

/** FR-011: these leaf operations require a still-current staff assignment. */
export const ASSIGNMENT_GATED_OPERATIONS: ReadonlySet<InstitutionAuthorityOperation> =
  new Set<InstitutionAuthorityOperation>(ASSIGNABLE_OPERATIONS);

/**
 * FR-013: provider operations a merchant binding may be bound to. Empty until
 * a provider operation is admitted by the release profile; no provider or
 * banking ownership fact is assumed, so every proposal is refused today.
 */
export const ADMITTED_MERCHANT_PROVIDER_OPERATIONS: readonly string[] =
  Object.freeze([] as string[]);

let activeAdmitted: readonly string[] = ADMITTED_MERCHANT_PROVIDER_OPERATIONS;

export function isProviderOperationAdmitted(
  providerOperationId: string,
): boolean {
  return activeAdmitted.includes(providerOperationId);
}

/**
 * Behaviour-test seam ONLY: lets a jest spec exercise the admitted-provider
 * paths while production admits none. Throws outside a jest worker, so no
 * runtime code path can admit a provider. Returns a restore function.
 */
export function overrideAdmittedMerchantProvidersForTest(
  admittedProviderOperations: readonly string[],
): () => void {
  if (!process.env.JEST_WORKER_ID) {
    throw new Error('overrideAdmittedMerchantProvidersForTest is test-only');
  }
  const previous = activeAdmitted;
  activeAdmitted = Object.freeze([...admittedProviderOperations]);
  return () => {
    activeAdmitted = previous;
  };
}

/** Error vocabulary: every key resolves to a registered ErrorCode (status from ERROR_STATUS_MAP). */
export const INSTITUTION_AUTHORITY_ERRORS = {
  CAPABILITY_DENIED: ErrorCode.INSTITUTION_AUTHORITY_CAPABILITY_DENIED,
  ASSIGNMENT_NOT_CURRENT:
    ErrorCode.INSTITUTION_AUTHORITY_ASSIGNMENT_NOT_CURRENT,
  ASSIGNMENT_OVERLAP: ErrorCode.INSTITUTION_AUTHORITY_ASSIGNMENT_OVERLAP,
  ASSIGNMENT_INTERVAL_INVALID:
    ErrorCode.INSTITUTION_AUTHORITY_ASSIGNMENT_INTERVAL_INVALID,
  ASSIGNMENT_REVOKED:
    ErrorCode.INSTITUTION_AUTHORITY_ASSIGNMENT_ALREADY_REVOKED,
  STAFF_NOT_IN_TENANT: ErrorCode.INSTITUTION_AUTHORITY_STAFF_NOT_FOUND,
  INTENT_CONFLICT: ErrorCode.INSTITUTION_AUTHORITY_INTENT_CONFLICT,
  CONCURRENT_CHANGE: ErrorCode.INSTITUTION_AUTHORITY_CONCURRENT_CHANGE,
  RECIPIENTS_NOT_ACCEPTED: ErrorCode.COMMUNICATION_RECIPIENTS_NOT_ACCEPTED,
  AUDIENCE_TOO_LARGE: ErrorCode.COMMUNICATION_AUDIENCE_TOO_LARGE,
  COMPOSITION_ALTERED: ErrorCode.COMMUNICATION_COMPOSITION_CONTENT_ALTERED,
  UNVERIFIED_OWNER: ErrorCode.MERCHANT_OWNER_UNVERIFIED,
  PROVIDER_OPERATION_NOT_ADMITTED:
    ErrorCode.MERCHANT_PROVIDER_OPERATION_NOT_ADMITTED,
  SELF_APPROVAL: ErrorCode.MERCHANT_BINDING_SELF_APPROVAL,
  BINDING_SUBSTITUTED: ErrorCode.MERCHANT_BINDING_SUBSTITUTED,
  BINDING_NOT_PROPOSED: ErrorCode.MERCHANT_BINDING_NOT_PROPOSED,
  BINDING_ALREADY_REVOKED: ErrorCode.MERCHANT_BINDING_ALREADY_REVOKED,
  INITIATION_DENIED: ErrorCode.MERCHANT_BINDING_INITIATION_DENIED,
} as const satisfies Record<string, ErrorCode>;

export type InstitutionAuthorityErrorKey =
  keyof typeof INSTITUTION_AUTHORITY_ERRORS;

export function authorityError(
  key: InstitutionAuthorityErrorKey,
  message: string,
  details?: Record<string, unknown>,
): DomainException {
  return new DomainException(
    INSTITUTION_AUTHORITY_ERRORS[key],
    message,
    details,
  );
}

/** Acting principal: every field comes only from the verified session. */
export interface AuthorityActor {
  tenantId: string;
  userId: string;
  /** True only when this session proved a second factor. */
  secondFactorVerified?: boolean;
}

type AuthorityRequest = Parameters<typeof requestGrantPrincipalId>[0] &
  Parameters<typeof requestTenantId>[0];

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(req: AuthorityRequest): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === req.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/** Refuses an impersonated request before any read. */
export function authorityActorOf(req: AuthorityRequest): AuthorityActor {
  const userId = requestGrantPrincipalId(req);
  return {
    tenantId: requestTenantId(req),
    userId,
    secondFactorVerified: secondFactorProven(req),
  };
}

type AuthorityDb = CapabilityHoldingClient &
  Pick<Prisma.TransactionClient, 'staff_leaf_assignments'>;

const logger = new Logger('InstitutionAuthority');

/** Denial log: operation id, denial class and a hashed reference only. */
export function logAuthorityDenial(
  operation: string,
  denialClass: string,
  reference: string,
): void {
  const ref = createHash('sha256').update(reference).digest('hex').slice(0, 16);
  logger.warn(JSON.stringify({ operation, denial: denialClass, ref }));
}

/** 404 unless the id is a non-group (leaf) organization of the caller's tenant. */
export async function assertLeafOrganization(
  db: AuthorityDb,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const leaf = await db.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId, type: { not: 'group' } },
    select: { id: true },
  });
  if (!leaf) throw new NotFoundException('School not found in tenant');
}

/** Leaf + named school grant (+ current assignment for gated operations). */
export async function assertLeafAuthority(
  db: AuthorityDb,
  actor: AuthorityActor,
  organizationId: string,
  operation: InstitutionAuthorityOperation,
  at: Date = new Date(),
): Promise<void> {
  await assertLeafOrganization(db, actor.tenantId, organizationId);
  const held = await holdsCapability(
    actor.tenantId,
    organizationId,
    operation,
    actor.userId,
    at,
    db,
    actor.secondFactorVerified === true,
  );
  if (!held) {
    logAuthorityDenial(operation, 'capability', organizationId);
    throw authorityError(
      'CAPABILITY_DENIED',
      'This operation is not granted for that school',
    );
  }
  if (ASSIGNMENT_GATED_OPERATIONS.has(operation)) {
    await assertCurrentAssignment(db, actor, organizationId, operation, at);
  }
}

/** FR-010: only a still-current, unrevoked assignment for the exact leaf and operation. */
export async function assertCurrentAssignment(
  db: AuthorityDb,
  actor: AuthorityActor,
  organizationId: string,
  operation: InstitutionAuthorityOperation,
  at: Date = new Date(),
): Promise<void> {
  const current = await db.staff_leaf_assignments.findFirst({
    where: currentAssignmentWhere(actor, organizationId, operation, at),
    select: { id: true },
  });
  if (!current) {
    logAuthorityDenial(operation, 'assignment', organizationId);
    throw authorityError(
      'ASSIGNMENT_NOT_CURRENT',
      'No current assignment permits this operation in that school',
    );
  }
}

export function currentAssignmentWhere(
  actor: AuthorityActor,
  organizationId: string,
  operation: string,
  at: Date,
): Prisma.staff_leaf_assignmentsWhereInput {
  return {
    tenant_id: actor.tenantId,
    organization_id: organizationId,
    staff_user_id: actor.userId,
    operation_id: operation,
    revoked_at: null,
    effective_from: { lte: at },
    OR: [{ effective_to: null }, { effective_to: { gt: at } }],
  };
}

/**
 * FR-009: the leaves on which the caller holds the named grant for the
 * operation, intersected with non-group organizations of the tenant. A
 * group-root administrator with no leaf grant receives an empty list.
 */
export async function authorizedLeafIds(
  db: AuthorityDb,
  actor: AuthorityActor,
  operation: InstitutionAuthorityOperation,
): Promise<string[]> {
  const granted = await schoolsWhereCapabilityHeld(
    actor.tenantId,
    operation,
    actor.userId,
    new Date(),
    db,
    actor.secondFactorVerified === true,
  );
  if (granted.length === 0) return [];
  const leaves = await db.organizations.findMany({
    where: {
      tenant_id: actor.tenantId,
      id: { in: granted },
      type: { not: 'group' },
    },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: 500,
  });
  return leaves.map((leaf) => leaf.id);
}

/** Stable digest of the request an intent first carried. */
export function authorityDigest(payload: Record<string, unknown>): string {
  return createHash('sha256')
    .update(JSON.stringify(payload, Object.keys(payload).sort()))
    .digest('hex');
}

/** The migration these authorities fail closed against until it is applied. */
export const AUTHORITY_MIGRATION =
  '20261110124526_62_institution_model_records.sql';

export const AUTHORITY_SCHEMA = [
  'Institution authority records',
  AUTHORITY_MIGRATION,
] as const;

/** Audit row written in the SAME transaction as the effect it records. */
export async function auditAuthority(
  tx: Prisma.TransactionClient,
  actor: AuthorityActor,
  organizationId: string,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, unknown> = {},
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      school_id: organizationId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: changes as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}

/** P2034 (serialization failure / deadlock) and P2002 mean a concurrent writer won. */
export function isSerializationConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === 'P2034' || error.code === 'P2002')
  );
}
