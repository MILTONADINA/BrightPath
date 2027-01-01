import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ApproverFamily } from '../approver-grants/approver-families';
import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import {
  principalInSchool,
  securityIntentDigest,
  type SecurityActor,
} from './security-operations.helper';

export const SECURITY_LIFECYCLE_AUTHORITY = 'SECURITY_LIFECYCLE_AUTHORITY';
export type SecurityLifecycleOperation =
  | 'security.entry_procedure.publish'
  | 'facility.workorder_type.publish'
  | 'facility.workorder.safety.record';

/** Server-owned adapter, never a caller-supplied grant or a role-label map.
 * Resolves a CURRENT school appointment on this transaction, including the
 * grantor's current delegation ceiling. SecurityOpsModule binds the school's
 * named-approver adapter (security-lifecycle-appointments.helper.ts).
 */
export interface SecurityLifecycleAuthoritySource extends NamedApproverDirectory {
  resolve(
    tx: Prisma.TransactionClient,
    actor: SecurityActor,
    operation: SecurityLifecycleOperation,
    now: Date,
  ): Promise<{
    tenantId: string;
    schoolId: string;
    principalId: string;
    operation: SecurityLifecycleOperation;
    appointedBy: string;
    authorityReference: string;
    effectiveFrom: Date;
    effectiveTo: Date;
  } | null>;
}

export function lifecycleUnavailable(code: string): never {
  throw new ServiceUnavailableException({ code, available: false });
}

export function invalidLifecycleCommand(): never {
  throw new BadRequestException({ code: 'SECURITY_LIFECYCLE_INVALID' });
}

export function lifecycleConflict(): never {
  throw new ConflictException({ code: 'SECURITY_LIFECYCLE_STALE_OR_REUSED' });
}

export function assertLifecycleId(id: string): void {
  if (!isUUID(id)) invalidLifecycleCommand();
}

/** Opaque reviewed-document references only, never free text or URLs. */
export function validAuthorityReference(value: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/.test(value);
}

/** A source that can tell "nobody is named" from "you are not the one". */
export interface NamedApproverDirectory {
  hasNamedApprover?(
    schoolOrInstitutionId: string,
    family: ApproverFamily,
    personId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** FR-027: gives the screen what it needs to prompt for naming an approver. */
export async function requireSomeoneNamed(
  source: NamedApproverDirectory,
  schoolId: string,
  family: ApproverFamily,
  code: string,
  personId?: string,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (
    source.hasNamedApprover &&
    !(await source.hasNamedApprover(schoolId, family, personId, tx))
  )
    // Code and message are what reach a screen: the filter drops other fields.
    throw new ForbiddenException({
      code,
      message:
        'No approver named yet. Invite a person and name them as an approver.',
      prompt: 'name_approver',
      family,
    });
}

/** The approver family each lifecycle act is named under. */
const LIFECYCLE_FAMILIES: Record<SecurityLifecycleOperation, ApproverFamily> = {
  'security.entry_procedure.publish': 'security.entry_procedures',
  'facility.workorder_type.publish': 'security.work_order_types',
  'facility.workorder.safety.record': 'security.facility_safety',
};

export async function requireLifecycleAuthority(
  source: SecurityLifecycleAuthoritySource | undefined,
  tx: Prisma.TransactionClient,
  actor: SecurityActor,
  operation: SecurityLifecycleOperation,
  now: Date,
): Promise<string> {
  if (!source)
    lifecycleUnavailable('SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE');
  await requireSomeoneNamed(
    source,
    actor.schoolId,
    LIFECYCLE_FAMILIES[operation],
    'SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED',
    actor.userId,
    tx,
  );
  const grant = await source.resolve(tx, actor, operation, now);
  if (
    !grant ||
    grant.tenantId !== actor.tenantId ||
    grant.schoolId !== actor.schoolId ||
    grant.principalId !== actor.userId ||
    grant.operation !== operation ||
    !isUUID(grant.appointedBy) ||
    grant.appointedBy === actor.userId ||
    !validAuthorityReference(grant.authorityReference) ||
    !(grant.effectiveFrom.getTime() <= now.getTime()) ||
    !(grant.effectiveTo.getTime() > now.getTime()) ||
    !(await principalInSchool(tx, actor, actor.userId))
  ) {
    new Logger('SecurityLifecycle').warn(
      `Security lifecycle denied: ${operation}`,
    );
    throw new ForbiddenException({
      code: 'SECURITY_LIFECYCLE_AUTHORITY_REQUIRED',
    });
  }
  return grant.authorityReference;
}

export const lifecycleScope = (actor: SecurityActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.schoolId,
});

/** The immutable row id is also the intent id. Its atomic audit fact binds the
 * complete command (including actor, expected predecessor and scope). Legacy
 * rows without that receipt cannot be impersonated as a successful retry.
 */
export async function requireLifecycleReplay(
  tx: Prisma.TransactionClient,
  actor: SecurityActor,
  operation: SecurityLifecycleOperation,
  id: string,
  command: unknown,
): Promise<void> {
  const receipt = await tx.audit_logs.findFirst({
    where: {
      tenant_id: actor.tenantId,
      school_id: actor.schoolId,
      user_id: actor.userId,
      action: operation,
      resource_id: id,
      status: 'success',
    },
    select: { changes: true },
  });
  const changes = receipt?.changes;
  if (
    !changes ||
    typeof changes !== 'object' ||
    Array.isArray(changes) ||
    changes.request_digest !== securityIntentDigest(operation, actor, command)
  )
    lifecycleConflict();
}

export function lifecycleAuditChanges(
  actor: SecurityActor,
  operation: SecurityLifecycleOperation,
  command: unknown,
  authorityReference: string,
) {
  return {
    request_digest: securityIntentDigest(operation, actor, command),
    authority_reference: authorityReference,
  };
}
