/**
 * BPB-API-REPLAY FR-006 / FR-007 / US-56.2. reserve(): headroom, RESERVED row
 * and audit fact inside the intent transaction. initiate(): effect-time
 * recheck; denial retains the intent; INDETERMINATE before the provider call.
 * reconcile(): narrow capability, status only, never a replacement initiation.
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
import {
  type ApiReplayEffectIntent,
  type ApiReplayEffectScope,
  type ApiReplayInitiateResult,
  claimApiReplayEffectIndeterminate,
  emailWithheld,
  loadApiReplayEffect,
  recordApiReplayEffectEvent,
} from './api-replay-effect-boundary.helper';

export type {
  ApiReplayEffectIntent,
  ApiReplayEffectScope,
  ApiReplayInitiateResult,
} from './api-replay-effect-boundary.helper';

@Injectable()
export class ApiReplayEffectBoundaryService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(API_REPLAY_PROVIDER_PORT)
    private readonly provider: ApiReplayProviderPort,
    @Inject(API_REPLAY_HEADROOM_PORT)
    private readonly headroom: ApiReplayHeadroomPort,
    @Inject(API_REPLAY_PROFILE_PORT)
    private readonly profile: ApiReplayProfilePort,
  ) {}

  /** Reserve headroom, the effect row and its audit fact before initiation. */
  async reserve(
    tx: Prisma.TransactionClient,
    scope: ApiReplayEffectScope,
    intent: ApiReplayEffectIntent,
  ): Promise<string> {
    const handle = await this.headroom.reserve(
      scope.tenantId,
      intent.provider,
      intent.intentId,
    );
    if (!handle) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
        'No provider headroom is available for this effect',
      );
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
    await recordApiReplayEffectEvent(tx, scope, row.id, 'idempotency.reserved');
    return row.id;
  }

  /** Effect-time recheck, then INDETERMINATE before the provider is called. */
  async initiate(
    scope: ApiReplayEffectScope,
    effectId: string,
    payload?: unknown,
    reminderLearner?: string,
  ): Promise<ApiReplayInitiateResult> {
    const row = await loadApiReplayEffect(this.prisma, scope, effectId);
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
      await recordApiReplayEffectEvent(
        this.prisma,
        scope,
        row.id,
        'idempotency.denied',
      );
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
        'This action is no longer authorized; nothing was sent',
      );
    }
    if (!(await claimApiReplayEffectIndeterminate(this.prisma, scope, row.id)))
      throw apiReplayIndeterminate(row, row.intent_id, row.id);
    if (await emailWithheld(this.prisma, row, payload, reminderLearner))
      return { state: 'INDETERMINATE', withheld: true };
    try {
      const { reference } = await this.provider.initiate(
        row.id,
        row.provider,
        payload,
      );
      await this.prisma.api_replay_external_effects.updateMany({
        where: {
          id: row.id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
        },
        data: { provider_reference: reference, updated_at: new Date() },
      });
      // Provider acceptance is not confirmation: the row stays INDETERMINATE
      // until authenticated status reconciliation (FR-006).
      return { state: 'INDETERMINATE', reference };
    } catch {
      // Outcome unknown: the row stays INDETERMINATE for reconciliation.
      return { state: 'INDETERMINATE' };
    }
  }

  /** Authenticated status reconciliation; never initiates a replacement. */
  async reconcile(
    scope: ApiReplayEffectScope,
    effectId: string,
    reconcileAuthorized: boolean,
  ): Promise<{ state: string }> {
    const row = await loadApiReplayEffect(this.prisma, scope, effectId);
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
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED,
        'Reconciliation is not authorized',
      );
    }
    if (row.state !== 'INDETERMINATE') return { state: row.state };
    const status = await this.provider.status(row.id, row.provider_reference);
    if (status === 'UNKNOWN') return { state: 'INDETERMINATE' };
    await this.prisma.$transaction(async (tx) => {
      await tx.api_replay_external_effects.updateMany({
        where: {
          id: row.id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          state: 'INDETERMINATE',
        },
        data: {
          state: status,
          reconciled_at: new Date(),
          reconciled_by: scope.actorId,
          updated_at: new Date(),
        },
      });
      await recordApiReplayEffectEvent(
        tx,
        scope,
        row.id,
        'idempotency.reconciled',
      );
    });
    return { state: status };
  }
}
