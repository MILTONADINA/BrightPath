import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  canAssignWorkOrder,
  canCompleteWorkOrder,
  evaluateWorkOrderClose,
} from '../common/graph-security-operations-policy-helper';
import {
  afterSecurityCursor,
  assertSameIntent,
  auditSecurityOperation,
  decodeSecurityCursor,
  isUniqueViolation,
  principalInSchool,
  securityIntentDigest,
  securityPage,
  securityPageLimit,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import {
  appendWorkOrderEvent,
  findWorkOrder,
  priorWorkOrderEvent,
  requireWorkOrder,
  workOrderStateInvalid,
  workOrderTypeEvidence,
  workOrderTypeUnconfigured,
  workOrderView,
  type WorkOrderRow,
} from './facility-work-orders.helper';
import type {
  SecurityOpsCursorQueryDto,
  SecurityOpsWorkOrderAssignDto,
  SecurityOpsWorkOrderCompleteDto,
  SecurityOpsWorkOrderCreateDto,
} from './dto/security-operations.dto';

/**
 * Facility work orders under their own authority (US-33.4; FR-001..FR-003).
 *
 * Tenant and leaf school come from the caller; every read, assignment and
 * completion predicates the same scope. Create and close replay by intent to
 * the one prior outcome. A linked security report is informational only and
 * grants no access, assignment or approval.
 */
@Injectable()
export class FacilityWorkOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(actor: SecurityActor, dto: SecurityOpsWorkOrderCreateDto, now = new Date()) {
    const digest = securityIntentDigest('facility.workorder.create', actor, dto);
    const prior = await findWorkOrder(this.prisma, actor, dto.id);
    if (prior) {
      assertSameIntent(prior.create_digest, digest);
      return workOrderView(this.prisma, actor, prior);
    }
    const type = await workOrderTypeEvidence(this.prisma, actor, dto.type_code);
    if (!type) throw workOrderTypeUnconfigured();
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.facility_work_orders.create({
          data: {
            id: dto.id,
            tenant_id: actor.tenantId,
            organization_id: actor.schoolId,
            type_code: dto.type_code,
            type_version: type.version,
            title: dto.title,
            location_label: dto.location_label,
            linked_security_incident_id: dto.linked_security_incident_id ?? null,
            linked_maintenance_request_id: dto.linked_maintenance_request_id ?? null,
            status: 'open',
            created_by: actor.userId,
            create_digest: digest,
            created_at: now,
            updated_at: now,
          },
        });
        await appendWorkOrderEvent(tx, actor, { workOrderId: dto.id, type: 'created', intentId: dto.id, digest, changes: {}, at: now });
        await auditSecurityOperation(tx, actor, { action: 'facility.workorder.created', resourceType: 'FacilityWorkOrder', resourceId: dto.id });
        return created;
      });
      return workOrderView(this.prisma, actor, row as WorkOrderRow);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await requireWorkOrder(this.prisma, actor, dto.id);
      assertSameIntent(winner.create_digest, digest);
      return workOrderView(this.prisma, actor, winner);
    }
  }

  async assign(actor: SecurityActor, id: string, dto: SecurityOpsWorkOrderAssignDto, now = new Date()) {
    const order = await requireWorkOrder(this.prisma, actor, id);
    const digest = securityIntentDigest('facility.workorder.assign', actor, { id, ...dto });
    if (await priorWorkOrderEvent(this.prisma, actor, id, dto.intent_id, digest)) {
      return workOrderView(this.prisma, actor, await requireWorkOrder(this.prisma, actor, id));
    }
    if (!canAssignWorkOrder(order.status)) throw workOrderStateInvalid(order.status);
    if (!(await principalInSchool(this.prisma, actor, dto.assignee_id))) {
      throw securityRecordNotFound();
    }
    await this.mutate(actor, id, order.status, { assignee_id: dto.assignee_id, status: 'assigned' }, {
      type: 'assigned', intentId: dto.intent_id, digest, changes: {}, at: now,
    });
    return workOrderView(this.prisma, actor, await requireWorkOrder(this.prisma, actor, id));
  }

  /** FR-002: close needs the type's evidence; it never sets "site safe". */
  async complete(actor: SecurityActor, id: string, dto: SecurityOpsWorkOrderCompleteDto, now = new Date()) {
    const order = await requireWorkOrder(this.prisma, actor, id);
    const digest = securityIntentDigest('facility.workorder.complete', actor, { id, ...dto });
    if (await priorWorkOrderEvent(this.prisma, actor, id, dto.intent_id, digest)) {
      return workOrderView(this.prisma, actor, await requireWorkOrder(this.prisma, actor, id));
    }
    if (!canCompleteWorkOrder(order.status)) throw workOrderStateInvalid(order.status);
    const type = await workOrderTypeEvidence(this.prisma, actor, order.type_code, order.type_version);
    const verdict = evaluateWorkOrderClose(type?.kinds ?? null, dto.evidence);
    if (!verdict.ok) {
      if (verdict.refusal === 'type_unconfigured') throw workOrderTypeUnconfigured();
      throw new DomainException(
        ErrorCode.FACILITY_WORK_ORDER_EVIDENCE_REQUIRED,
        'Closing this work order needs its configured completion evidence',
        { missing: verdict.missing },
      );
    }
    const evidence = dto.evidence.map((e) => ({ kind: e.kind, reference: e.reference }));
    await this.mutate(actor, id, order.status, {
      status: 'completed', completed_by: actor.userId, completed_at: now, completion_evidence: evidence,
    }, { type: 'completed', intentId: dto.intent_id, digest, changes: { evidence_items: evidence.length }, at: now });
    return workOrderView(this.prisma, actor, await requireWorkOrder(this.prisma, actor, id));
  }

  async get(actor: SecurityActor, id: string) {
    return workOrderView(this.prisma, actor, await requireWorkOrder(this.prisma, actor, id));
  }

  async list(actor: SecurityActor, query: SecurityOpsCursorQueryDto) {
    const limit = securityPageLimit(query.limit);
    const rows = (await this.prisma.facility_work_orders.findMany({
      where: { tenant_id: actor.tenantId, organization_id: actor.schoolId, ...afterSecurityCursor(decodeSecurityCursor(query.cursor)) },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })) as WorkOrderRow[];
    const page = securityPage(rows, limit);
    const data = await Promise.all(page.data.map((r) => workOrderView(this.prisma, actor, r)));
    return { ...page, data };
  }

  /** Compare-and-set on the observed status, with the event and audit. */
  private async mutate(
    actor: SecurityActor,
    id: string,
    fromStatus: string,
    data: Prisma.facility_work_ordersUpdateManyMutationInput,
    event: { type: 'assigned' | 'completed'; intentId: string; digest: string; changes: Record<string, number>; at: Date },
  ) {
    try {
      await this.prisma.$transaction(async (tx) => {
        const res = await tx.facility_work_orders.updateMany({
          where: { id, tenant_id: actor.tenantId, organization_id: actor.schoolId, status: fromStatus },
          data: { ...data, updated_at: event.at },
        });
        if (res.count !== 1) throw workOrderStateInvalid(fromStatus);
        await appendWorkOrderEvent(tx, actor, { workOrderId: id, ...event });
        await auditSecurityOperation(tx, actor, { action: `facility.workorder.${event.type}`, resourceType: 'FacilityWorkOrder', resourceId: id, changes: event.changes });
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      if (!(await priorWorkOrderEvent(this.prisma, actor, id, event.intentId, event.digest))) throw error;
    }
  }
}
