import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TenancyLifecycleLiftSuspensionDto,
  TenancyLifecycleSuspendEntitlementsDto,
} from './dto/entitlement-suspension.dto';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
} from './tenancy-lifecycle-intent.helper';
import {
  lockTenantRow,
  recordedEffectiveAt,
} from './tenant-restriction.helper';
import {
  readSuspension,
  readTenantSubscription,
  recordSuspensionTransition,
  resolveMappedOperations,
  type EntitlementSuspensionRow,
} from './entitlement-suspension.helper';
import { inForceSuspensions } from './entitlement-suspension-choices.helper';
import { liftSuspensionInTx } from './entitlement-suspension-lift.helper';

/**
 * BP-SAAS-SUSPEND-001 (feature 36 FR-010): suspend and lift of the dependent
 * entitlements of one subscription, each a separately catalogued operator
 * transition (ENTITLEMENT_SUSPEND / ENTITLEMENT_SUSPEND_LIFT) with its own
 * intent, reason and append-only audit fact. Only the operations the approved
 * map resolves stop (LifecycleBoundaryGuard); retained paths never stop and
 * nothing is deleted. SUSPEND is list C (disabled): the grant source stays
 * deny-by-default, so these run only under an approved grant.
 */
@Injectable()
export class EntitlementSuspensionService {
  constructor(private readonly prisma: PrismaService) {}

  inForce(tenantId: string, subscriptionId: string, actorUserId: string) {
    return inForceSuspensions(
      this.prisma,
      tenantId,
      subscriptionId,
      actorUserId,
    );
  }

  async suspend(
    tenantId: string,
    subscriptionId: string,
    actorUserId: string,
    dto: TenancyLifecycleSuspendEntitlementsDto,
    now = new Date(),
    /** The authority question again, after the lock (feature 36 FR-008a). */
    liveAgain?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<EntitlementSuspensionRow> {
    const keys = [...dto.entitlement_keys].sort();
    const digest = lifecycleRequestDigest('ENTITLEMENT_SUSPEND', {
      tenant_id: tenantId,
      subscription_id: subscriptionId,
      entitlement_keys: keys,
      map_version: dto.map_version,
      actor_id: actorUserId,
      effective_at: dto.effective_at,
      reason: dto.reason,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockTenantRow(tx, tenantId);
      await liveAgain?.(tx);
      const replay = replayOrRefuse(
        await tx.entitlement_suspension_events.findUnique({
          where: {
            tenant_id_intent_id: {
              tenant_id: tenantId,
              intent_id: dto.intent_id,
            },
          },
        }),
        digest,
      );
      if (replay) {
        return readSuspension(
          tx,
          tenantId,
          replay.subscription_id,
          replay.suspension_id,
        );
      }
      await readTenantSubscription(tx, tenantId, subscriptionId);

      const current = await tx.entitlement_suspensions.findFirst({
        where: {
          tenant_id: tenantId,
          subscription_id: subscriptionId,
          state: 'in_force',
        },
      });
      if (current) {
        throw new DomainException(
          ErrorCode.ENTITLEMENT_SUSPENSION_CONFLICT,
          'A suspension is already in force for this subscription',
          { suspension_id: current.id, state: current.state },
        );
      }
      const operations = await resolveMappedOperations(
        tx,
        dto.map_version,
        keys,
      );
      const effectiveAt = recordedEffectiveAt(dto.effective_at, now);
      const row = await tx.entitlement_suspensions.create({
        data: {
          tenant_id: tenantId,
          subscription_id: subscriptionId,
          state: 'in_force',
          entitlement_keys: keys,
          mapped_operations: operations,
          map_version: dto.map_version,
          effective_at: effectiveAt,
          reason: dto.reason,
          suspended_by: actorUserId,
          version: 1,
        },
      });
      await recordSuspensionTransition(tx, {
        tenantId,
        subscriptionId,
        suspensionId: row.id,
        actorUserId,
        transition: 'suspend',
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
    subscriptionId: string,
    suspensionId: string,
    actorUserId: string,
    dto: TenancyLifecycleLiftSuspensionDto,
    now = new Date(),
    /** The authority question again, after the lock (feature 36 FR-008a). */
    liveAgain?: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<EntitlementSuspensionRow> {
    const digest = lifecycleRequestDigest('ENTITLEMENT_SUSPEND_LIFT', {
      tenant_id: tenantId,
      subscription_id: subscriptionId,
      suspension_id: suspensionId,
      actor_id: actorUserId,
      effective_at: dto.effective_at,
      reason: dto.reason,
    });
    return this.prisma.$transaction(async (tx) => {
      await lockTenantRow(tx, tenantId);
      await liveAgain?.(tx);
      const replay = replayOrRefuse(
        await tx.entitlement_suspension_events.findUnique({
          where: {
            tenant_id_intent_id: {
              tenant_id: tenantId,
              intent_id: dto.intent_id,
            },
          },
        }),
        digest,
      );
      if (replay) {
        return readSuspension(
          tx,
          tenantId,
          replay.subscription_id,
          replay.suspension_id,
        );
      }
      return liftSuspensionInTx(
        tx,
        tenantId,
        subscriptionId,
        suspensionId,
        actorUserId,
        dto,
        digest,
        now,
      );
    });
  }
}
