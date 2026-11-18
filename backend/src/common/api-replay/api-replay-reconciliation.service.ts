/**
 * BPB-API-REPLAY FR-010 / US-56.2 — narrow, tenant- and school-scoped
 * reconciliation reads and the reconcile action. Both capabilities are
 * deny-by-default (OWNER-GRANT-001), so every call is refused until granted.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../organization-scope.helper';
import {
  API_REPLAY_CAPABILITIES,
  type ApiReplayCapability,
  holdsApiReplayCapability,
} from './api-replay.capabilities';
import { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import {
  apiReplayKeysetWhere,
  decodeApiReplayCursor,
  encodeApiReplayCursor,
} from './api-replay-reconciliation-read.helper';
import type {
  ApiReplayIndeterminatePageDto,
  ApiReplayIntentStatusDto,
} from './dto/api-replay-reconciliation.dto';

export interface ApiReplayCaller {
  readonly tenantId: string;
  readonly actorId: string;
  readonly roles: readonly string[];
  readonly scope: ActorOrganizationScope;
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
    this.require(caller, API_REPLAY_CAPABILITIES.statusRead);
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
    this.require(caller, API_REPLAY_CAPABILITIES.statusRead);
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
    };
  }

  async reconcile(
    caller: ApiReplayCaller,
    effectId: string,
  ): Promise<{ state: string }> {
    this.require(caller, API_REPLAY_CAPABILITIES.reconcile);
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
    return this.effects.reconcile(
      {
        tenantId: caller.tenantId,
        organizationId: row.organization_id,
        actorId: caller.actorId,
      },
      effectId,
      true,
    );
  }

  private require(
    caller: ApiReplayCaller,
    capability: ApiReplayCapability,
  ): void {
    if (
      !caller.tenantId ||
      !holdsApiReplayCapability(caller.roles, capability)
    ) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED,
        'Reconciliation is not authorized',
      );
    }
  }
}
