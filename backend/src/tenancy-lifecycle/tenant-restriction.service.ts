import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TenancyLifecycleLiftRestrictionDto,
  TenancyLifecycleRestrictTenantDto,
} from './dto/tenant-restriction.dto';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
} from './tenancy-lifecycle-intent.helper';
import {
  lockTenantRow,
  readRestriction,
  recordRestrictionTransition,
  recordedEffectiveAt,
  type TenantRestrictionRow,
} from './tenant-restriction.helper';

/**
 * BP-TENANT-RESTRICT-001 (feature 36 FR-022): restrict/suspend and lift are two
 * separately catalogued operator-only transitions, each with its own operation
 * id, reason, intent and audit fact. Nothing is deleted: a lift only closes the
 * restriction window; the rows and every tenant record stay.
 */
@Injectable()
export class TenantRestrictionService {
  constructor(private readonly prisma: PrismaService) {}

  async restrict(
    tenantId: string,
    actorUserId: string,
    dto: TenancyLifecycleRestrictTenantDto,
    now = new Date(),
  ): Promise<TenantRestrictionRow> {
    const digest = lifecycleRequestDigest('TENANT_RESTRICT', {
      tenant_id: tenantId,
      kind: dto.kind,
      effective_at: dto.effective_at,
      reason: dto.reason,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockTenantRow(tx, tenantId);
      const replay = replayOrRefuse(
        await tx.tenant_restriction_events.findUnique({
          where: {
            tenant_id_intent_id: {
              tenant_id: tenantId,
              intent_id: dto.intent_id,
            },
          },
        }),
        digest,
      );
      if (replay) return readRestriction(tx, tenantId, replay.restriction_id);

      const current = await tx.tenant_restrictions.findFirst({
        where: { tenant_id: tenantId, state: 'in_force' },
      });
      if (current) {
        throw new DomainException(
          ErrorCode.TENANT_RESTRICTION_CONFLICT,
          'A restriction is already in force for this tenant',
          { restriction_id: current.id, state: current.state },
        );
      }
      const effectiveAt = recordedEffectiveAt(dto.effective_at, now);
      const row = await tx.tenant_restrictions.create({
        data: {
          tenant_id: tenantId,
          kind: dto.kind,
          state: 'in_force',
          effective_at: effectiveAt,
          reason: dto.reason,
          restricted_by: actorUserId,
          version: 1,
        },
      });
      await recordRestrictionTransition(tx, {
        tenantId,
        actorUserId,
        restrictionId: row.id,
        transition: 'restrict',
        effectiveAt,
        reason: dto.reason,
        intentId: dto.intent_id,
        digest,
      });
      return row;
    });
  }

  async lift(
    tenantId: string,
    restrictionId: string,
    actorUserId: string,
    dto: TenancyLifecycleLiftRestrictionDto,
    now = new Date(),
  ): Promise<TenantRestrictionRow> {
    const digest = lifecycleRequestDigest('TENANT_RESTRICT_LIFT', {
      tenant_id: tenantId,
      restriction_id: restrictionId,
      effective_at: dto.effective_at,
      reason: dto.reason,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockTenantRow(tx, tenantId);
      const replay = replayOrRefuse(
        await tx.tenant_restriction_events.findUnique({
          where: {
            tenant_id_intent_id: {
              tenant_id: tenantId,
              intent_id: dto.intent_id,
            },
          },
        }),
        digest,
      );
      if (replay) return readRestriction(tx, tenantId, replay.restriction_id);

      const current = await readRestriction(tx, tenantId, restrictionId);
      // Concurrent lift loser (or an already closed window) sees the recorded state.
      if (current.state !== 'in_force') return current;
      const liftAt = recordedEffectiveAt(dto.effective_at, now);
      // A lift at or before the effective time cancels the restriction outright.
      const state =
        liftAt.getTime() <= current.effective_at.getTime()
          ? 'cancelled'
          : 'lifted';
      const won = await tx.tenant_restrictions.updateMany({
        where: {
          id: restrictionId,
          tenant_id: tenantId,
          state: 'in_force',
          version: current.version,
        },
        data: {
          state,
          lift_effective_at: liftAt,
          lift_reason: dto.reason,
          lifted_by: actorUserId,
          version: { increment: 1 },
        },
      });
      if (won.count !== 1) return readRestriction(tx, tenantId, restrictionId);
      await recordRestrictionTransition(tx, {
        tenantId,
        actorUserId,
        restrictionId,
        transition: 'lift',
        effectiveAt: liftAt,
        reason: dto.reason,
        intentId: dto.intent_id,
        digest,
      });
      return readRestriction(tx, tenantId, restrictionId);
    });
  }
}
