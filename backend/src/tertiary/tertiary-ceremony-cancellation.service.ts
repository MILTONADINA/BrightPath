import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryCancelRegistrationDto } from './dto/tertiary-graduation.dto';
import { auditTertiary } from './tertiary-db.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-scope.helper';

const SELECT = {
  id: true,
  ceremony_id: true,
  award_id: true,
  state: true,
} as const;

/**
 * Registration cancellation (FR-014): the registration row is kept as history,
 * its state moves to CANCELLED and a CANCELLED event is appended; a repeated
 * request returns the already-cancelled registration.
 */
@Injectable()
export class TertiaryCeremonyCancellationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async cancel(
    actor: TertiaryActor,
    ceremonyId: string,
    registrationId: string,
    dto: TertiaryCancelRegistrationDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    return this.prisma.$transaction(async (tx) => {
      const registration = await tx.tertiary_ceremony_registrations.findFirst({
        where: {
          id: registrationId,
          ceremony_id: ceremonyId,
          ...scopeWhere(ctx),
        },
        select: SELECT,
      });
      if (!registration) throw tertiaryNotFound('Registration');
      if (registration.state === 'CANCELLED')
        return { ...registration, replayed: true };
      await tx.tertiary_ceremony_registrations.update({
        where: { id: registrationId, ...scopeWhere(ctx) },
        data: { state: 'CANCELLED' },
      });
      await tx.tertiary_ceremonies.update({
        where: { id: ceremonyId, ...scopeWhere(ctx) },
        data: { reserved_count: { increment: -1 } },
      });
      await tx.tertiary_ceremony_registration_events.create({
        data: {
          ...scopeWhere(ctx),
          registration_id: registrationId,
          event: 'CANCELLED',
          reason: 'cancelled_by_request',
          actor_id: ctx.actorId,
          intent_id: dto.intent_id,
        },
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_ceremony_registration_cancelled',
        registrationId,
      );
      return { ...registration, state: 'CANCELLED', replayed: false };
    });
  }
}
