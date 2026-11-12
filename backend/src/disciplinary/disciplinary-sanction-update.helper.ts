import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from './disciplinary-access';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { findSanctionPage } from './disciplinary-page.helper';
import { UpdateSanctionDto } from './dto/disciplinary.dto';

/**
 * FR-020 / ADR-006 shared legacy-discipline scope primitives, plus the sanction
 * update path. The legacy tables (behavior_incidents, discipline_actions,
 * disciplinary_hearings, disciplinary_sanctions, counseling_sessions) carry no
 * organization_id, so the school leaf of every row is its student's school.
 * Prisma runs as service_role and bypasses RLS: these predicates are the only
 * isolation on the backend path.
 */

/** The server-derived caller of a legacy discipline operation. */
export interface DisciplineActor {
  tenantId: string;
  actorId: string;
}

/** Derive the actor from the verified JWT only (never from the body). */
export function disciplineActorOf(req: {
  user?: { tenant_id?: string | null; sub?: string | null };
}): DisciplineActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
  };
}

/**
 * Students of the tenant inside the caller's schools. A tenant-wide caller
 * (ADR-006 transitional null-row reading, organization-scope.helper) gets `{}`
 * for the school part; the tenant is always predicated. Soft-deleted students
 * are NOT excluded: discipline history is retained by design.
 */
export function studentLeafWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.studentsWhereInput {
  return {
    tenant_id: tenantId,
    ...requiredOrganizationRecordScopeWhere(scope),
  } as Prisma.studentsWhereInput;
}

/** Live incident of the tenant whose student is in the caller's schools. */
export function incidentLeafWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.behavior_incidentsWhereInput {
  return {
    tenant_id: tenantId,
    deleted_at: null,
    students: studentLeafWhere(tenantId, scope),
  };
}

/** The caller's school scope for one capability role set (fails closed 403). */
export function resolveDisciplineScope(
  prisma: PrismaService,
  actor: DisciplineActor,
  roles: readonly string[],
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    actor.tenantId,
    actor.actorId,
    roles,
  );
}

/** In-transaction audit row for a legacy discipline write (no payload echoed). */
export function auditDiscipline(
  tx: Prisma.TransactionClient,
  actor: DisciplineActor,
  action: string,
  resourceType: string,
  resourceId: string,
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.actorId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      status: 'success',
    },
  });
}

/**
 * FR-003 / FR-020: edit the non-status, non-finding fields of a sanction.
 * UpdateSanctionDto no longer carries `status` (the whitelist rejects it), so a
 * completed sanction can never be reopened through this path; status moves only
 * through completeSanction's compare-and-set and the conduct decision
 * operations. The write is predicated on tenant AND the school leaf (via the
 * parent incident's student) and carries an in-transaction audit row.
 */
export async function updateScopedSanction(
  prisma: PrismaService,
  id: string,
  actor: DisciplineActor,
  dto: UpdateSanctionDto,
) {
  const scope = await resolveDisciplineScope(
    prisma,
    actor,
    DISCIPLINE_MANAGE_ROLES,
  );
  const where: Prisma.disciplinary_sanctionsWhereInput = {
    id,
    tenant_id: actor.tenantId,
    students: studentLeafWhere(actor.tenantId, scope),
    behavior_incidents: incidentLeafWhere(actor.tenantId, scope),
  };
  const data: Prisma.disciplinary_sanctionsUpdateManyMutationInput = {
    sanction_type: dto.sanction_type,
    start_date: dto.start_date ? new Date(dto.start_date) : undefined,
    end_date: dto.end_date ? new Date(dto.end_date) : undefined,
    notes: dto.notes,
    updated_at: new Date(),
  };
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.disciplinary_sanctions.updateMany({
      where,
      data,
    });
    if (count === 0) throw new NotFoundException('Sanction not found');
    await auditDiscipline(
      tx,
      actor,
      'discipline.sanction.updated',
      'disciplinary_sanction',
      id,
    );
    return tx.disciplinary_sanctions.findFirst({
      where: { id, tenant_id: actor.tenantId },
    });
  });
}

/**
 * FR-020: list sanctions of the tenant whose student AND live parent incident
 * are in the caller's schools. Paginated (max 100) by findSanctionPage.
 */
export async function findScopedSanctions(
  prisma: PrismaService,
  actor: DisciplineActor,
  filters?: {
    studentId?: string;
    incidentId?: string;
    type?: string;
    status?: string;
    active?: boolean;
    page?: number;
    limit?: number;
  },
) {
  const scope = await resolveDisciplineScope(
    prisma,
    actor,
    DISCIPLINE_READ_ROLES,
  );
  const where: Prisma.disciplinary_sanctionsWhereInput = {
    tenant_id: actor.tenantId,
    students: studentLeafWhere(actor.tenantId, scope),
    // R6-04: drop sanctions whose parent incident was soft-deleted.
    behavior_incidents: incidentLeafWhere(actor.tenantId, scope),
  };
  if (filters?.studentId) where.student_id = filters.studentId;
  if (filters?.incidentId) where.incident_id = filters.incidentId;
  if (filters?.type) where.sanction_type = filters.type;
  if (filters?.status) where.status = filters.status;
  if (filters?.active) {
    where.status = 'active';
    // end_date is @db.Date: a sanction ending today is still active (gte).
    const today = await startOfTenantLocalDay(prisma, actor.tenantId);
    where.OR = [{ end_date: null }, { end_date: { gte: today } }];
  }
  return findSanctionPage(prisma, where, filters?.page, filters?.limit);
}
