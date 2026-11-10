import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadScopedStaff, type Tx } from './employment-appeal.helper';
import { assertExitEffective } from './employment-exit-custody.rules';
import { CreateExitCustodyItemDto } from './dto/employment-exit-custody.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 US-16.6: exit custody work items. Each item is opened for an effective
 * exit, tracked separately and completed once. Opening writes only the item and a
 * value-free audit row: no staff column, salary or payroll record changes (FR-019).
 */
@Injectable()
export class EmploymentExitCustodyService {
  constructor(private prisma: PrismaService) {}

  open(
    staffId: string,
    transitionId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CreateExitCustodyItemDto,
    actorUserId: string,
  ) {
    return this.inTransaction(() =>
      this.prisma.$transaction(async (tx) => {
        const staff = await loadScopedStaff(tx, tenantId, scope, staffId);
        if (!staff) throw new BadRequestException('Staff member not found');

        const replay = await tx.employment_exit_work_items.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          if (
            replay.staff_id === staff.id &&
            replay.exit_transition_id === transitionId &&
            replay.item_kind === dto.item_kind
          ) {
            return replay;
          }
          throw new ConflictException(
            'This intent id was already used for a different custody item',
          );
        }

        const exit = await tx.employment_transitions.findFirst({
          where: { id: transitionId, tenant_id: tenantId, staff_id: staff.id },
          select: { id: true, effective_date: true },
        });
        if (!exit) throw new BadRequestException('Employment exit not found');
        assertExitEffective(exit.effective_date, new Date());

        const item = await tx.employment_exit_work_items.create({
          data: {
            tenant_id: tenantId,
            organization_id: staff.organization_id,
            staff_id: staff.id,
            exit_transition_id: exit.id,
            item_kind: dto.item_kind,
            intent_id: dto.intent_id,
            evidence_ref: dto.evidence_ref ?? null,
            opened_by: actorUserId,
          },
        });
        await this.audit(tx, tenantId, actorUserId, item, 'opened');
        return item;
      }, SERIALIZABLE),
    );
  }

  complete(
    itemId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    actorUserId: string,
  ) {
    return this.inTransaction(() =>
      this.prisma.$transaction(async (tx) => {
        const item = await tx.employment_exit_work_items.findFirst({
          where: { id: itemId, tenant_id: tenantId },
        });
        if (!item) throw new BadRequestException('Exit work item not found');
        const inScope = await loadScopedStaff(
          tx,
          tenantId,
          scope,
          item.staff_id,
        );
        if (!inScope) throw new BadRequestException('Exit work item not found');
        if (item.status === 'done') return item;

        const updated = await tx.employment_exit_work_items.updateMany({
          where: { id: item.id, tenant_id: tenantId, status: 'open' },
          data: {
            status: 'done',
            completed_by: actorUserId,
            completed_at: new Date(),
          },
        });
        if (updated.count !== 1) {
          throw new ConflictException(
            'This work item was completed concurrently',
          );
        }
        await this.audit(tx, tenantId, actorUserId, item, 'completed');
        return { ...item, status: 'done', completed_by: actorUserId };
      }, SERIALIZABLE),
    );
  }

  private audit(
    tx: Tx,
    tenantId: string,
    actorUserId: string,
    item: { staff_id: string; organization_id: string; item_kind: string },
    event: 'opened' | 'completed',
  ) {
    return tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: `employment_exit_item.${event}`,
        resource_type: 'staff',
        resource_id: item.staff_id,
        school_id: item.organization_id,
        changes: { item_kind: item.item_kind },
        status: 'success',
      },
    });
  }

  private async inTransaction<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This exit custody intent was already recorded',
        );
      }
      throw error;
    }
  }
}
