import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertIndependentReviewer,
  assertMayRecordRestoration,
  type EmploymentAppealOutcome,
} from './employment-appeal.rules';
import {
  auditAppealEvent,
  loadScopedAppeal,
  openAppealInTransaction,
} from './employment-appeal.helper';
import {
  CreateEmploymentAppealDto,
  CreateEmploymentRestorationDto,
} from './dto/employment-appeal.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 US-16.4: appeal and restore without erasing history. Opening, review
 * and restoration are each one serializable transaction with a value-free audit
 * row (FR-023). A restoration is a new linked row; it never edits the original
 * transition or re-issues revoked grants (FR-014).
 */
@Injectable()
export class EmploymentAppealService {
  constructor(private prisma: PrismaService) {}

  open(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CreateEmploymentAppealDto,
    actorUserId: string,
  ) {
    return this.inTransaction(() =>
      this.prisma.$transaction(
        (tx) =>
          openAppealInTransaction(
            tx,
            staffId,
            tenantId,
            scope,
            dto,
            actorUserId,
          ),
        SERIALIZABLE,
      ),
    );
  }

  resolve(
    appealId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    outcome: EmploymentAppealOutcome,
    actorUserId: string,
  ) {
    return this.inTransaction(() =>
      this.prisma.$transaction(async (tx) => {
        const appeal = await loadScopedAppeal(tx, appealId, tenantId, scope);
        assertIndependentReviewer(
          actorUserId,
          appeal.decided_by,
          appeal.opened_by,
        );
        if (appeal.outcome) {
          if (appeal.outcome === outcome) return appeal;
          throw new ConflictException(
            'This appeal was already resolved with a different outcome',
          );
        }
        const updated = await tx.employment_appeals.updateMany({
          where: { id: appeal.id, tenant_id: tenantId, outcome: null },
          data: {
            outcome,
            reviewer_user_id: actorUserId,
            resolved_at: new Date(),
          },
        });
        if (updated.count !== 1) {
          throw new ConflictException('This appeal was resolved concurrently');
        }
        await auditAppealEvent(tx, tenantId, actorUserId, appeal, 'resolved', {
          outcome,
        });
        return { ...appeal, outcome, reviewer_user_id: actorUserId };
      }, SERIALIZABLE),
    );
  }

  restore(
    appealId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: CreateEmploymentRestorationDto,
    actorUserId: string,
  ) {
    return this.inTransaction(() =>
      this.prisma.$transaction(async (tx) => {
        const appeal = await loadScopedAppeal(tx, appealId, tenantId, scope);
        assertMayRecordRestoration(actorUserId, appeal.decided_by);
        if (appeal.outcome !== 'upheld') {
          throw new UnprocessableEntityException({
            code: 'APPEAL_NOT_UPHELD',
            message: 'Only an upheld appeal can be restored',
          });
        }
        const existing = await tx.employment_restorations.findFirst({
          where: { tenant_id: tenantId, appeal_id: appeal.id },
        });
        if (existing) {
          if (existing.intent_id === dto.intent_id) return existing;
          throw new ConflictException(
            'This appeal already has a restoration recorded',
          );
        }
        const restoration = await tx.employment_restorations.create({
          data: {
            tenant_id: tenantId,
            organization_id: appeal.organization_id,
            staff_id: appeal.staff_id,
            appeal_id: appeal.id,
            intent_id: dto.intent_id,
            restored_by: actorUserId,
          },
        });
        await auditAppealEvent(tx, tenantId, actorUserId, appeal, 'restored', {
          outcome: 'upheld',
        });
        return restoration;
      }, SERIALIZABLE),
    );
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
          'This employment appeal intent was already recorded',
        );
      }
      throw error;
    }
  }
}
