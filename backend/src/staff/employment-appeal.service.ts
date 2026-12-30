import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertMayRecordRestoration } from './employment-appeal.rules';
import {
  auditAppealEvent,
  createRestorationWithRemedies,
  loadScopedAppeal,
  openAppealInTransaction,
  withRestorationRemedies,
} from './employment-appeal.helper';
import { resolveAppealInTransaction } from './employment-appeal-resolve.helper';
import { appendAppealEvent } from './employment-appeal-history.helper';
import {
  CreateEmploymentAppealDto,
  CreateEmploymentRestorationDto,
  ResolveEmploymentAppealDto,
} from './dto/employment-appeal.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 US-16.4 and FR-002: appeal, review and restore without erasing history.
 * Each step is one serializable transaction (FR-023, FR-014).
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
    dto: ResolveEmploymentAppealDto,
    actorUserId: string,
  ) {
    return this.inTransaction(() =>
      this.prisma.$transaction(
        (tx) =>
          resolveAppealInTransaction(
            tx,
            appealId,
            tenantId,
            scope,
            dto,
            actorUserId,
          ),
        SERIALIZABLE,
      ),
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
          if (existing.intent_id === dto.intent_id) {
            return withRestorationRemedies(tx, tenantId, existing);
          }
          throw new ConflictException(
            'This appeal already has a restoration recorded',
          );
        }
        const restoration = await createRestorationWithRemedies(tx, {
          tenantId,
          appeal,
          intentId: dto.intent_id,
          actorUserId,
          remedies: dto.remedies,
        });
        await appendAppealEvent(tx, {
          tenantId,
          appeal,
          kind: 'restored',
          intentId: dto.intent_id,
          actorUserId,
          snapshot: { restoration_id: restoration.id },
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
