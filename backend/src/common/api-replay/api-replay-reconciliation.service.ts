/**
 * BPB-API-REPLAY FR-010 / US-56.2 — narrow, tenant- and school-scoped
 * reconciliation reads and the reconcile action. The route guard admits a named
 * school capability holder and sets the school scope these queries carry.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../organization-scope.helper';
import { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import {
  apiReplayKeysetWhere,
  decodeApiReplayCursor,
  encodeApiReplayCursor,
} from './api-replay-reconciliation-read.helper';
import {
  reconcileConfirmation,
  requireUnusedIntent,
} from './api-replay-reconcile-write.helper';
import type {
  ApiReplayIndeterminatePageDto,
  ApiReplayIntentStatusDto,
} from './dto/api-replay-reconciliation.dto';

export interface ApiReplayCaller {
  readonly tenantId: string;
  readonly actorId: string;
  readonly scope: ActorOrganizationScope;
  readonly sessionId?: string | null;
}

@Injectable()
export class ApiReplayReconciliationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly effects: ApiReplayEffectBoundaryService,
  ) {}

  async intentStatus(
    caller: ApiReplayCaller,
    intentId: string,
  ): Promise<ApiReplayIntentStatusDto> {
    this.require(caller);
    const orgWhere = requiredOrganizationRecordScopeWhere(caller.scope);
    const effect = await this.prisma.api_replay_external_effects.findFirst({
      where: { tenant_id: caller.tenantId, intent_id: intentId, ...orgWhere },
      select: { id: true, state: true, catalogue_operation_id: true },
    });
    if (effect) {
      return {
        intent_id: intentId,
        state: effect.state,
        effect_id: effect.id,
        catalogue_operation_id: effect.catalogue_operation_id,
      };
    }
    const identity = await this.prisma.idempotency_keys.findFirst({
      where: { tenant_id: caller.tenantId, intent_id: intentId, ...orgWhere },
      select: { state: true, catalogue_operation_id: true },
    });
    if (!identity?.state || !identity.catalogue_operation_id) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Intent not found',
      );
    }
    return {
      intent_id: intentId,
      state: identity.state,
      effect_id: null,
      catalogue_operation_id: identity.catalogue_operation_id,
    };
  }

  async listIndeterminate(
    caller: ApiReplayCaller,
    query: { limit?: number; cursor?: string },
  ): Promise<ApiReplayIndeterminatePageDto> {
    this.require(caller);
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const cursor = query.cursor ? decodeApiReplayCursor(query.cursor) : null;
    if (query.cursor && !cursor)
      throw new BadRequestException('Invalid cursor');
    const rows = await this.prisma.api_replay_external_effects.findMany({
      where: {
        tenant_id: caller.tenantId,
        state: 'INDETERMINATE',
        ...requiredOrganizationRecordScopeWhere(caller.scope),
        ...apiReplayKeysetWhere(cursor),
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      select: {
        id: true,
        intent_id: true,
        catalogue_operation_id: true,
        created_at: true,
      },
    });
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map((r) => ({
        effect_id: r.id,
        intent_id: r.intent_id,
        catalogue_operation_id: r.catalogue_operation_id,
        created_at: r.created_at.toISOString(),
      })),
      next_cursor:
        rows.length > limit && last
          ? encodeApiReplayCursor({ createdAt: last.created_at, id: last.id })
          : null,
      pagination: 'LIVE_KEYSET',
    };
  }

  async reconcile(
    caller: ApiReplayCaller,
    effectId: string,
    intentId: string,
  ): Promise<{ state: string }> {
    this.require(caller);
    const row = await this.prisma.api_replay_external_effects.findFirst({
      where: {
        id: effectId,
        tenant_id: caller.tenantId,
        ...requiredOrganizationRecordScopeWhere(caller.scope),
      },
      select: { organization_id: true },
    });
    if (!row)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Effect not found',
      );
    const scope = {
      tenantId: caller.tenantId,
      organizationId: row.organization_id,
      actorId: caller.actorId,
    };
    await requireUnusedIntent(this.prisma, scope, effectId, intentId);
    return this.effects.reconcile(
      scope,
      effectId,
      true,
      reconcileConfirmation({
        scope,
        effectId,
        intentId,
        sessionId: caller.sessionId ?? null,
      }),
    );
  }

  private require(caller: ApiReplayCaller): void {
    if (!caller.tenantId) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED,
        'Reconciliation is not authorized',
      );
    }
  }
}
