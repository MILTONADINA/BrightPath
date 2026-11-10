/**
 * BPB-API-REPLAY FR-006 / FR-007 / US-56.2 — external effects are reserved
 * first and stay reconcilable.
 *
 * reserve()   — inside the caller's intent transaction: provider headroom and a
 *               RESERVED effect row plus its durable audit fact, one per intent.
 * initiate()  — rechecks authority at the boundary; on denial the reserved
 *               intent is retained and nothing is sent. Before the provider is
 *               called the row becomes INDETERMINATE, and it stays so until an
 *               authenticated status reconciliation.
 * reconcile() — narrow capability only; reads provider status and never starts
 *               a replacement initiation, even after revocation.
 * Every query carries tenant_id AND organization_id.
 */
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  API_REPLAY_HEADROOM_PORT,
  API_REPLAY_PROFILE_PORT,
  API_REPLAY_PROVIDER_PORT,
  type ApiReplayHeadroomPort,
  type ApiReplayProfilePort,
  type ApiReplayProviderPort,
} from './api-replay-effect.ports';
import { recheckEffectAuthority } from './api-replay-effect-authority.helper';
import { apiReplayIndeterminate } from './api-replay-timeout.helper';

export interface ApiReplayEffectScope {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly actorId: string;
}

export interface ApiReplayEffectIntent {
  readonly intentId: string;
  readonly catalogueOperationId: string;
  readonly provider: string;
}

type EffectEvent =
  | 'idempotency.reserved'
  | 'idempotency.indeterminate'
  | 'idempotency.reconciled'
  | 'idempotency.denied';

@Injectable()
export class ApiReplayEffectBoundaryService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(API_REPLAY_PROVIDER_PORT) private readonly provider: ApiReplayProviderPort,
    @Inject(API_REPLAY_HEADROOM_PORT) private readonly headroom: ApiReplayHeadroomPort,
    @Inject(API_REPLAY_PROFILE_PORT) private readonly profile: ApiReplayProfilePort,
  ) {}

  /** Reserve headroom, the effect row and its audit fact before initiation. */
  async reserve(
    tx: Prisma.TransactionClient,
    scope: ApiReplayEffectScope,
    intent: ApiReplayEffectIntent,
  ): Promise<string> {
    const handle = await this.headroom.reserve(scope.tenantId, intent.provider, intent.intentId);
    if (!handle) {
      throw new DomainException(ErrorCode.IDEMPOTENCY_EFFECT_DENIED, 'No provider headroom is available for this effect');
    }
    const row = await tx.api_replay_external_effects.create({
      data: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: intent.intentId,
        catalogue_operation_id: intent.catalogueOperationId,
        actor_id: scope.actorId,
        provider: intent.provider,
        state: 'RESERVED',
        headroom_reservation: handle,
      },
      select: { id: true },
    });
    await this.event(tx, scope, row.id, 'idempotency.reserved');
    return row.id;
  }

  /** Effect-time recheck, then INDETERMINATE before the provider is called. */
  async initiate(scope: ApiReplayEffectScope, effectId: string): Promise<{ state: 'INDETERMINATE' }> {
    const row = await this.load(scope, effectId);
    if (row.state !== 'RESERVED') {
      // Already initiated: a retry is reconciled, never re-sent.
      throw apiReplayIndeterminate(row, row.intent_id, row.id);
    }
    const verdict = await recheckEffectAuthority(this.prisma, this.profile, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: row.actor_id,
      catalogueOperationId: row.catalogue_operation_id,
      mode: 'INITIATE',
      headroomReserved: !!row.headroom_reservation,
      auditFactDurable: true,
      intentReserved: true,
      reconcileAuthorized: false,
    });
    if (!verdict.allow) {
      await this.event(this.prisma, scope, row.id, 'idempotency.denied');
      throw new DomainException(ErrorCode.IDEMPOTENCY_EFFECT_DENIED, 'This action is no longer authorized; nothing was sent');
    }
    const claimed = await this.prisma.api_replay_external_effects.updateMany({
      where: { id: row.id, tenant_id: scope.tenantId, organization_id: scope.organizationId, state: 'RESERVED' },
      data: { state: 'INDETERMINATE', updated_at: new Date() },
    });
    if (claimed.count !== 1) throw apiReplayIndeterminate(row, row.intent_id, row.id);
    await this.event(this.prisma, scope, row.id, 'idempotency.indeterminate');
    try {
      const { reference } = await this.provider.initiate(row.id, row.provider);
      await this.prisma.api_replay_external_effects.updateMany({
        where: { id: row.id, tenant_id: scope.tenantId, organization_id: scope.organizationId },
        data: { provider_reference: reference, updated_at: new Date() },
      });
    } catch {
      // Outcome unknown: the row stays INDETERMINATE for reconciliation.
    }
    return { state: 'INDETERMINATE' };
  }

  /** Authenticated status reconciliation; never initiates a replacement. */
  async reconcile(
    scope: ApiReplayEffectScope,
    effectId: string,
    reconcileAuthorized: boolean,
  ): Promise<{ state: string }> {
    const row = await this.load(scope, effectId);
    const verdict = await recheckEffectAuthority(this.prisma, this.profile, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: scope.actorId,
      catalogueOperationId: row.catalogue_operation_id,
      mode: 'RECONCILE',
      headroomReserved: true,
      auditFactDurable: true,
      intentReserved: true,
      reconcileAuthorized,
    });
    if (!verdict.allow) {
      throw new DomainException(ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED, 'Reconciliation is not authorized');
    }
    if (row.state !== 'INDETERMINATE') return { state: row.state };
    const status = await this.provider.status(row.id, row.provider_reference);
    if (status === 'UNKNOWN') return { state: 'INDETERMINATE' };
    await this.prisma.$transaction(async (tx) => {
      await tx.api_replay_external_effects.updateMany({
        where: { id: row.id, tenant_id: scope.tenantId, organization_id: scope.organizationId, state: 'INDETERMINATE' },
        data: { state: status, reconciled_at: new Date(), reconciled_by: scope.actorId, updated_at: new Date() },
      });
      await this.event(tx, scope, row.id, 'idempotency.reconciled');
    });
    return { state: status };
  }

  private async load(scope: ApiReplayEffectScope, effectId: string) {
    const row = await this.prisma.api_replay_external_effects.findFirst({
      where: { id: effectId, tenant_id: scope.tenantId, organization_id: scope.organizationId },
      select: {
        id: true, intent_id: true, catalogue_operation_id: true, actor_id: true,
        provider: true, state: true, provider_reference: true, headroom_reservation: true,
      },
    });
    if (!row) throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Effect not found');
    return { ...row, catalogueOperationId: row.catalogue_operation_id };
  }

  private async event(
    db: Pick<Prisma.TransactionClient, 'api_replay_effect_events'>,
    scope: ApiReplayEffectScope,
    effectId: string,
    event: EffectEvent,
  ): Promise<void> {
    await db.api_replay_effect_events.create({
      data: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        effect_id: effectId,
        event,
        actor_id: scope.actorId,
      },
    });
  }
}
