import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  auditSecurityOperation,
  decodeSecurityCursor,
  securityPage,
  securityPageLimit,
  type SecurityActor,
} from './security-operations.helper';
import type { SecurityOpsCursorQueryDto } from './dto/security-operations.dto';
import { safetyView } from './security-governed-views.helper';
import { requireWorkOrder } from './facility-work-orders.helper';
import {
  refuseOwnWork,
  requireSecondReleaser,
} from './facility-safety-decision-rules.helper';
import {
  assertLifecycleId,
  invalidLifecycleCommand,
  lifecycleAuditChanges,
  lifecycleConflict,
  lifecycleScope,
  requireLifecycleAuthority,
  requireLifecycleReplay,
  SECURITY_LIFECYCLE_AUTHORITY,
  type SecurityLifecycleAuthoritySource,
} from './security-governed-lifecycle.helper';

export interface FacilitySafetyDecisionCommand {
  id: string;
  workOrderId: string;
  decision: 'site_safe' | 'not_safe';
  supersedesId: string | null;
}

/** A separately appointed safety holder appends a decision; work-order
 * management/completion never implies safety authority. Corrections append and
 * replay is bound to the complete command through the atomic audit receipt.
 * The appointment is the school's nomination (FR-016); no release admission.
 */
@Injectable()
export class FacilitySafetyDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(SECURITY_LIFECYCLE_AUTHORITY)
    private readonly authority?: SecurityLifecycleAuthoritySource,
  ) {}

  /** One order's decision history, newest first, inside the caller's school. */
  async list(
    actor: SecurityActor,
    workOrderId: string,
    query: SecurityOpsCursorQueryDto,
  ) {
    await requireWorkOrder(this.prisma, actor, workOrderId);
    const limit = securityPageLimit(query.limit);
    const cursor = decodeSecurityCursor(query.cursor);
    const rows =
      await this.prisma.facility_work_order_safety_decisions.findMany({
        where: {
          ...lifecycleScope(actor),
          work_order_id: workOrderId,
          ...(cursor && {
            OR: [
              { recorded_at: { lt: cursor.createdAt } },
              { recorded_at: cursor.createdAt, id: { lt: cursor.id } },
            ],
          }),
        },
        orderBy: [{ recorded_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      });
    const page = securityPage(
      rows.map((row) => ({ ...row, created_at: row.recorded_at })),
      limit,
    );
    return {
      ...page,
      data: page.data.map(safetyView),
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  async record(
    actor: SecurityActor,
    command: FacilitySafetyDecisionCommand,
    now = new Date(),
  ) {
    assertLifecycleId(command.id);
    assertLifecycleId(command.workOrderId);
    if (command.supersedesId !== null) assertLifecycleId(command.supersedesId);
    if (!['site_safe', 'not_safe'].includes(command.decision))
      invalidLifecycleCommand();
    const operation = 'facility.workorder.safety.record';
    return withNaturalKeyLock(
      this.prisma,
      'security-governed-lifecycle',
      [actor.tenantId, actor.schoolId],
      async (tx) => {
        const reference = await requireLifecycleAuthority(
          this.authority,
          tx,
          actor,
          operation,
          now,
        );
        const order = await requireWorkOrder(tx, actor, command.workOrderId);
        await refuseOwnWork(tx, actor, order);
        const scope = lifecycleScope(actor);
        const prior = await tx.facility_work_order_safety_decisions.findFirst({
          where: { ...scope, id: command.id },
        });
        if (prior) {
          await requireLifecycleReplay(
            tx,
            actor,
            operation,
            command.id,
            command,
          );
          return { decision: prior, replayed: true };
        }
        const latest = await tx.facility_work_order_safety_decisions.findFirst({
          where: { ...scope, work_order_id: command.workOrderId },
          orderBy: [{ recorded_at: 'desc' }, { id: 'desc' }],
          select: { id: true, recorded_at: true },
        });
        if (
          (latest?.id ?? null) !== command.supersedesId ||
          (latest && !(now.getTime() > latest.recorded_at.getTime()))
        )
          lifecycleConflict();
        await requireSecondReleaser(
          tx,
          actor,
          command.workOrderId,
          command.decision,
        );
        const decision = await tx.facility_work_order_safety_decisions.create({
          data: {
            ...scope,
            id: command.id,
            work_order_id: command.workOrderId,
            decision: command.decision,
            decided_by: actor.userId,
            authority_reference: reference,
            recorded_at: now,
          },
        });
        await auditSecurityOperation(tx, actor, {
          action: operation,
          resourceType: 'FacilitySafetyDecision',
          resourceId: decision.id,
          changes: {
            ...lifecycleAuditChanges(actor, operation, command, reference),
            supersedes_reference: command.supersedesId ?? 'none',
          },
        });
        return { decision, replayed: false };
      },
    );
  }
}
