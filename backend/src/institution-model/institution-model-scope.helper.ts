import { createHash } from 'node:crypto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../auth/roles.decorator';
import { assertActorScopedToOrganization } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * BPB-INSTITUTION-MODEL (feature 62) service primitives: the tenant and school
 * predicates, the idempotency digest and the in-transaction audit shared by the
 * FR-001, FR-002 and FR-012 services. Every query these services make carries
 * tenant_id AND organization_id, because Prisma runs as service_role and
 * bypasses RLS (FR-020).
 */

export const INSTITUTION_MODEL_MIGRATION =
  '20261110105130_institution_model_outcome_records.sql';

export const INSTITUTION_MODEL_SCHEMA = [
  'Institution model records',
  INSTITUTION_MODEL_MIGRATION,
] as const;

/** Only school administrators act on their own school's institution records. */
export const INSTITUTION_MODEL_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
] as const;

export type Db = PrismaService | Prisma.TransactionClient;

export interface InstitutionModelContext {
  tenantId: string;
  userId: string;
  organizationId: string;
}

/** Tenant and acting user come from the verified session, never the body. */
export function institutionActorOf(
  req: { user?: { sub?: string | null; tenant_id?: string | null } },
  organizationId: string,
): InstitutionModelContext {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
    organizationId,
  };
}

/** Role authority is checked per school; a row for another school adds nothing. */
export async function assertInstitutionScope(
  prisma: PrismaService,
  ctx: InstitutionModelContext,
): Promise<void> {
  await assertActorScopedToOrganization(
    prisma,
    ctx.tenantId,
    ctx.userId,
    ctx.organizationId,
    INSTITUTION_MODEL_ROLES,
  );
  const school = await prisma.organizations.findFirst({
    where: { id: ctx.organizationId, tenant_id: ctx.tenantId },
    select: { id: true },
  });
  if (!school) {
    throw new NotFoundException('School not found in tenant');
  }
}

/** Stable digest of the request an intent first carried. */
export function intentDigest(payload: Record<string, unknown>): string {
  return createHash('sha256')
    .update(JSON.stringify(payload, Object.keys(payload).sort()))
    .digest('hex');
}

/** The same intent with a different payload is a conflict, never a second row. */
export function intentConflict(): ConflictException {
  return new ConflictException({
    code: 'INSTITUTION_MODEL.INTENT.CONFLICT',
    message: 'This intent was already used for a different request',
  });
}

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

/** Audit row written in the SAME transaction as the effect it records. */
export async function auditInstitutionModel(
  tx: Prisma.TransactionClient,
  ctx: InstitutionModelContext,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, unknown> = {},
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      school_id: ctx.organizationId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: changes as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}
