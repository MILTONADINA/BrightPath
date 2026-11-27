import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  type AuthorityActor,
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertLeafAuthority,
  AUTHORITY_SCHEMA,
  auditAuthority,
  authorityDigest,
  authorityError,
  isSerializationConflict,
} from '../common/capabilities/institution-model-authority.capabilities';
import {
  InstitutionModelLeafPageQueryDto,
  InstitutionModelRevocationDto,
  InstitutionModelStaffAssignmentCreateDto,
} from './dto/organization-authority.dto';

const SELECT = {
  id: true,
  organization_id: true,
  staff_user_id: true,
  operation_id: true,
  effective_from: true,
  effective_to: true,
  revoked_at: true,
  revocation_reason: true,
  revocation_intent_id: true,
  intent_id: true,
  intent_digest: true,
  created_by: true,
  created_at: true,
} as const;

type AssignmentRow = Prisma.staff_leaf_assignmentsGetPayload<{ select: typeof SELECT }>;

/** Public projection: idempotency bookkeeping never leaves the service. */
function project(row: AssignmentRow) {
  const { intent_id, intent_digest, revocation_intent_id, ...rest } = row;
  void intent_id;
  void intent_digest;
  void revocation_intent_id;
  return rest;
}

/**
 * FR-010: a staff-to-leaf assignment is one effective-dated authorized
 * transition. Group directory presence (a staff row anywhere in the tenant)
 * only proves the person exists; it grants nothing. Only an unrevoked
 * assignment whose window covers "now" permits its exact operation in its
 * exact leaf (see assertCurrentAssignment), never a third leaf.
 */
@Injectable()
export class OrganizationStaffAssignmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(actor: AuthorityActor, dto: InstitutionModelStaffAssignmentCreateDto) {
    const from = new Date(dto.effective_from);
    const to = dto.effective_to ? new Date(dto.effective_to) : null;
    if (to && !(from.getTime() < to.getTime())) {
      throw authorityError('ASSIGNMENT_INTERVAL_INVALID', 'effective_from must be before effective_to');
    }
    const leaf = dto.organization_id;
    const digest = authorityDigest({
      organization_id: leaf,
      staff_user_id: dto.staff_user_id,
      operation_id: dto.operation_id,
      effective_from: from.toISOString(),
      effective_to: to ? to.toISOString() : null,
    });
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, leaf, OPS.STAFF_ASSIGNMENT_CREATE);
      const prior = await this.prisma.staff_leaf_assignments.findFirst({
        where: { tenant_id: actor.tenantId, organization_id: leaf, intent_id: dto.intent_id },
        select: SELECT,
      });
      if (prior) {
        if (prior.intent_digest !== digest) throw authorityError('INTENT_CONFLICT', 'Intent already used for a different request');
        return project(prior);
      }
      const staff = await this.prisma.staff.findFirst({
        where: { tenant_id: actor.tenantId, user_id: dto.staff_user_id },
        select: { id: true },
      });
      if (!staff) throw authorityError('STAFF_NOT_IN_TENANT', 'Staff member not found in tenant');
      try {
        const row = await this.prisma.$transaction(
          async (tx) => {
            const overlap = await tx.staff_leaf_assignments.findFirst({
              where: {
                tenant_id: actor.tenantId,
                organization_id: leaf,
                staff_user_id: dto.staff_user_id,
                operation_id: dto.operation_id,
                revoked_at: null,
                ...(to ? { effective_from: { lt: to } } : {}),
                OR: [{ effective_to: null }, { effective_to: { gt: from } }],
              },
              select: { id: true },
            });
            if (overlap) throw authorityError('ASSIGNMENT_OVERLAP', 'An assignment for this operation already covers that window');
            const created = await tx.staff_leaf_assignments.create({
              data: {
                tenant_id: actor.tenantId,
                organization_id: leaf,
                staff_user_id: dto.staff_user_id,
                operation_id: dto.operation_id,
                effective_from: from,
                effective_to: to,
                intent_id: dto.intent_id,
                intent_digest: digest,
                created_by: actor.userId,
              },
              select: SELECT,
            });
            await auditAuthority(tx, actor, leaf, 'staff_assignment.created', 'staff_leaf_assignment', created.id, {
              operation_id: dto.operation_id,
            });
            return created;
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        return project(row);
      } catch (error) {
        if (isSerializationConflict(error)) throw authorityError('CONCURRENT_CHANGE', 'A concurrent assignment change won; reload and retry');
        throw error;
      }
    });
  }

  async revoke(actor: AuthorityActor, id: string, dto: InstitutionModelRevocationDto) {
    const leaf = dto.organization_id;
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, leaf, OPS.STAFF_ASSIGNMENT_REVOKE);
      const scope = { id, tenant_id: actor.tenantId, organization_id: leaf };
      const row = await this.prisma.staff_leaf_assignments.findFirst({ where: scope, select: SELECT });
      if (!row) throw new NotFoundException('Assignment not found');
      if (row.revoked_at) {
        if (row.revocation_intent_id === dto.intent_id) return project(row);
        throw authorityError('ASSIGNMENT_REVOKED', 'Assignment is already revoked');
      }
      return this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const moved = await tx.staff_leaf_assignments.updateMany({
          where: { ...scope, revoked_at: null },
          data: {
            revoked_at: now,
            revoked_by: actor.userId,
            revocation_reason: dto.reason,
            revocation_intent_id: dto.intent_id,
            updated_at: now,
          },
        });
        if (moved.count !== 1) throw authorityError('ASSIGNMENT_REVOKED', 'Assignment is already revoked');
        await auditAuthority(tx, actor, leaf, 'staff_assignment.revoked', 'staff_leaf_assignment', id, {
          operation_id: row.operation_id,
        });
        const after = await tx.staff_leaf_assignments.findFirst({ where: scope, select: SELECT });
        return project(after as AssignmentRow);
      });
    });
  }

  async list(actor: AuthorityActor, query: InstitutionModelLeafPageQueryDto) {
    const leaf = query.organization_id;
    const limit = query.limit ?? 25;
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, leaf, OPS.STAFF_ASSIGNMENT_READ);
      const where = { tenant_id: actor.tenantId, organization_id: leaf };
      const [rows, total] = await Promise.all([
        this.prisma.staff_leaf_assignments.findMany({
          where: { ...where, ...(query.after ? { id: { gt: query.after } } : {}) },
          select: SELECT,
          orderBy: { id: 'asc' },
          take: limit + 1,
        }),
        this.prisma.staff_leaf_assignments.count({ where }),
      ]);
      const page = toIdCursorPage(rows, limit, total);
      return { data: page.data.map(project), meta: page.meta };
    });
  }
}
