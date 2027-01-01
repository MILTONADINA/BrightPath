import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import {
  loadScopedEmployment,
  mapEmploymentWriteError,
  SERIALIZABLE,
} from './employment-relationships.helper';
import {
  type ExitRequest,
  scheduleExitIn,
} from './employment-relationships-exit.helper';
import {
  cancelExitIn,
  decidableEmployment,
} from './employment-exit-cancel.helper';
import type { EmploymentActor } from './employment-write-fence.helper';
import type {
  EmploymentRelationshipsCancelExitDto,
  EmploymentRelationshipsExitDto,
} from './dto/employment-relationships.dto';

/**
 * BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001: an exit is a durable, cancellable
 * security transition with an effective instant. Scheduling or cancelling it
 * changes NO grant, session, employment history or academic/financial record.
 * Fencing at the boundary belongs to the grant/session workflow (Feature 21),
 * which this service never calls as a side effect.
 */
@Injectable()
export class EmploymentRelationshipsExitService {
  constructor(private readonly prisma: PrismaService) {}

  /** The offboarding flow (feature 16) admits its own caller. */
  async schedule(
    tenantId: string,
    scope: ActorOrganizationScope,
    employmentId: string,
    dto: ExitRequest,
    actorId: string,
    now: Date = new Date(),
  ) {
    try {
      return await this.prisma.$transaction(
        async (tx) =>
          scheduleExitIn(
            tx,
            tenantId,
            scope,
            await loadScopedEmployment(tx, tenantId, scope, employmentId),
            dto,
            actorId,
            now,
          ),
        SERIALIZABLE,
      );
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }

  /** The HR route: a stored grant, read again under the school's lock. */
  async scheduleGranted(
    actor: EmploymentActor,
    scope: ActorOrganizationScope,
    employmentId: string,
    dto: EmploymentRelationshipsExitDto,
    now: Date = new Date(),
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const employment = await beforeWrite(() =>
          decidableEmployment(tx, actor, scope, employmentId),
        );
        const row = await scheduleExitIn(
          tx,
          actor.tenantId,
          scope,
          employment,
          dto,
          actor.actorId,
          now,
        );
        return { ...row, acted_by: actor.actorId };
      }, SERIALIZABLE);
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }

  /** Cancelling gives access back: another person than the scheduler decides it. */
  async cancel(
    actor: EmploymentActor,
    scope: ActorOrganizationScope,
    employmentId: string,
    dto: EmploymentRelationshipsCancelExitDto,
    now: Date = new Date(),
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) => cancelExitIn(tx, actor, scope, employmentId, dto, now),
        SERIALIZABLE,
      );
    } catch (error) {
      return mapEmploymentWriteError(error);
    }
  }
}
