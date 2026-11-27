import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from '../attendance/attendance-intent.helper';
import { TertiaryRegisterCeremonyDto } from './dto/tertiary-graduation.dto';
import {
  auditTertiary,
  auditTertiaryRefusal,
  intentConflict,
  intentMatches,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { REGISTRATION_REFUSALS as REFUSALS } from './tertiary-ceremony-registration.helper';
import { ceremonyRegistrationAllowed } from './tertiary-graduation-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const SELECT = {
  id: true,
  ceremony_id: true,
  award_id: true,
  state: true,
} as const;

/**
 * Ceremony registration (FR-014): one reservation per (ceremony version,
 * award), idempotent by intent, bounded by the version's audience, capacity
 * and interval. Capacity is taken with an atomic counter increment inside the
 * transaction, so concurrent registrations can never exceed it. Cancelling
 * keeps the registration and its events as history.
 */
@Injectable()
export class TertiaryCeremonyRegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async register(
    actor: TertiaryActor,
    ceremonyId: string,
    dto: TertiaryRegisterCeremonyDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const byIntent =
      await this.prisma.tertiary_ceremony_registrations.findFirst({
        where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
        select: SELECT,
      });
    if (byIntent) {
      if (
        !intentMatches(byIntent, {
          ceremony_id: ceremonyId,
          award_id: dto.award_id,
        })
      ) {
        throw intentConflict();
      }
      return { ...byIntent, replayed: true };
    }
    let outcome: Awaited<
      ReturnType<TertiaryCeremonyRegistrationService['reserve']>
    >;
    try {
      outcome = await this.prisma.$transaction((tx) =>
        this.reserve(tx, ctx, ceremonyId, dto),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // A concurrent request for the same award won the one-reservation index.
      const winner =
        await this.prisma.tertiary_ceremony_registrations.findFirst({
          where: {
            ceremony_id: ceremonyId,
            award_id: dto.award_id,
            state: 'RESERVED',
            ...scopeWhere(ctx),
          },
          select: SELECT,
        });
      if (!winner) throw error;
      return { ...winner, replayed: true };
    }
    if (typeof outcome === 'string') {
      await auditTertiaryRefusal(
        this.audit,
        ctx,
        'tertiary_ceremony_registration',
        outcome,
      );
      throw REFUSALS[outcome]();
    }
    return outcome;
  }

  async reserve(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    ctx: TertiaryCtx,
    ceremonyId: string,
    dto: TertiaryRegisterCeremonyDto,
  ) {
    const ceremony = await tx.tertiary_ceremonies.findFirst({
      where: { id: ceremonyId, ...scopeWhere(ctx) },
      select: {
        id: true,
        status: true,
        audience: true,
        capacity: true,
        reserved_count: true,
        interval_start: true,
      },
    });
    const award = await tx.tertiary_awards.findFirst({
      where: { id: dto.award_id, ...scopeWhere(ctx) },
      select: { id: true, audience: true },
    });
    if (!ceremony || !award) throw tertiaryNotFound('Ceremony or award');
    const newer = await tx.tertiary_awards.findFirst({
      where: { supersedes_id: award.id, ...scopeWhere(ctx) },
      select: { id: true },
    });
    if (newer)
      throw stateConflict(
        'This award was corrected; register with the current award',
      );
    const existing = await tx.tertiary_ceremony_registrations.findFirst({
      where: {
        ceremony_id: ceremonyId,
        award_id: award.id,
        state: 'RESERVED',
        ...scopeWhere(ctx),
      },
      select: SELECT,
    });
    if (existing) return { ...existing, replayed: true };
    const verdict = ceremonyRegistrationAllowed(
      ceremony,
      { audience: award.audience, requestedAudience: dto.audience },
      tertiaryClock.now(),
    );
    if (!verdict.ok) return verdict.code;
    const bumped = await tx.tertiary_ceremonies.update({
      where: { id: ceremonyId, ...scopeWhere(ctx) },
      data: { reserved_count: { increment: 1 } },
      select: { reserved_count: true, capacity: true },
    });
    if (bumped.reserved_count > bumped.capacity)
      throw new DomainException(
        ErrorCode.TERTIARY_CAPACITY_FULL,
        'This ceremony is full',
      );
    const created = await tx.tertiary_ceremony_registrations.create({
      data: {
        ...scopeWhere(ctx),
        ceremony_id: ceremonyId,
        award_id: award.id,
        state: 'RESERVED',
        registered_by: ctx.actorId,
        intent_id: dto.intent_id,
      },
      select: SELECT,
    });
    await tx.tertiary_ceremony_registration_events.create({
      data: {
        ...scopeWhere(ctx),
        registration_id: created.id,
        event: 'REGISTERED',
        actor_id: ctx.actorId,
        intent_id: `registered:${created.id}`,
      },
    });
    await auditTertiary(
      this.audit,
      ctx,
      tx,
      'tertiary_ceremony_registration',
      created.id,
    );
    return { ...created, replayed: false };
  }
}
