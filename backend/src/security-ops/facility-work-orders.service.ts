import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { canAssignWorkOrder } from '../common/graph-security-operations-policy-helper';
import {
  afterSecurityCursor,
  decodeSecurityCursor,
  principalInSchool,
  securityIntentDigest,
  securityPage,
  securityPageLimit,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import {
  priorWorkOrderEvent,
  requireWorkOrder,
  workOrderStateInvalid,
  workOrderView,
  type WorkOrderRow,
} from './facility-work-orders.helper';
import {
  completeWorkOrder,
  createWorkOrder,
  mutate,
} from './facility-work-orders-write.helper';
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

  async create(
    actor: SecurityActor,
    dto: SecurityOpsWorkOrderCreateDto,
    now = new Date(),
  ) {
    return createWorkOrder(this.prisma, actor, dto, now);
  }

  async assign(
    actor: SecurityActor,
    id: string,
    dto: SecurityOpsWorkOrderAssignDto,
    now = new Date(),
  ) {
    const order = await requireWorkOrder(this.prisma, actor, id);
    const digest = securityIntentDigest('facility.workorder.assign', actor, {
      id,
      ...dto,
    });
    if (
      await priorWorkOrderEvent(this.prisma, actor, id, dto.intent_id, digest)
    ) {
      return workOrderView(
        this.prisma,
        actor,
        await requireWorkOrder(this.prisma, actor, id),
      );
    }
    if (!canAssignWorkOrder(order.status))
      throw workOrderStateInvalid(order.status);
    if (!(await principalInSchool(this.prisma, actor, dto.assignee_id))) {
      throw securityRecordNotFound();
    }
    await mutate(
      this.prisma,
      actor,
      id,
      order.status,
      { assignee_id: dto.assignee_id, status: 'assigned' },
      {
        type: 'assigned',
        intentId: dto.intent_id,
        digest,
        changes: {},
        at: now,
      },
    );
    return workOrderView(
      this.prisma,
      actor,
      await requireWorkOrder(this.prisma, actor, id),
    );
  }

  /** FR-002: close needs the type's evidence; it never sets "site safe". */
  async complete(
    actor: SecurityActor,
    id: string,
    dto: SecurityOpsWorkOrderCompleteDto,
    now = new Date(),
  ) {
    return completeWorkOrder(this.prisma, actor, id, dto, now);
  }

  async get(actor: SecurityActor, id: string) {
    return workOrderView(
      this.prisma,
      actor,
      await requireWorkOrder(this.prisma, actor, id),
    );
  }

  async list(actor: SecurityActor, query: SecurityOpsCursorQueryDto) {
    const limit = securityPageLimit(query.limit);
    const rows = (await this.prisma.facility_work_orders.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        ...afterSecurityCursor(decodeSecurityCursor(query.cursor)),
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })) as WorkOrderRow[];
    const page = securityPage(rows, limit);
    const data = await Promise.all(
      page.data.map((r) => workOrderView(this.prisma, actor, r)),
    );
    return { ...page, data, pagination: 'LIVE_KEYSET' as const };
  }
}
