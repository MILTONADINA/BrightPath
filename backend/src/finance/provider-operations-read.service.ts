import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  PROVIDER_OPERATION_GRANTS,
  type ProviderOperationGrants,
} from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  PROVIDER_OPERATION_ADAPTER,
  type ProviderOperationAdapter,
} from './provider-operation-adapter';
import {
  type ProviderOperationActor,
  type ProviderOperationView,
  assertCapabilityInSchool,
  toOperationView,
} from './provider-money-messages-identity.helper';
import {
  type IntentRow,
  findEffect,
  findScopedIntent,
} from './provider-operation-store.helper';
import {
  applyProviderResult,
  dispatchRequestFor,
} from './provider-operation-dispatch.helper';
import type { ProviderOperationListQueryDto } from './dto/provider-money-messages-identity.dto';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

const DEFAULT_PAGE = 25;
const MAX_PAGE = 100;

/**
 * Feature 75 reads and reconciliation. Status always comes from the backend
 * record; reconciliation asks the provider by QUERY and never resends.
 */
@Injectable()
export class ProviderOperationsReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    @Inject(PROVIDER_OPERATION_ADAPTER)
    private readonly adapter: ProviderOperationAdapter,
    @Inject(PROVIDER_OPERATION_GRANTS)
    private readonly grants: ProviderOperationGrants,
  ) {}

  async get(
    actor: ProviderOperationActor,
    id: string,
  ): Promise<ProviderOperationView> {
    const intent = await this.scoped(actor, id);
    await assertCapabilityInSchool(
      actor,
      this.grants,
      'finance.operation.read',
      intent.organization_id,
    );
    return toOperationView(intent, await findEffect(this.prisma, intent));
  }

  async list(
    actor: ProviderOperationActor,
    query: ProviderOperationListQueryDto,
  ): Promise<{ items: ProviderOperationView[]; next_cursor: string | null }> {
    await assertCapabilityInSchool(
      actor,
      this.grants,
      'finance.operation.read',
      query.organization_id,
    );
    const take = Math.min(query.limit ?? DEFAULT_PAGE, MAX_PAGE);
    const rows = (await this.prisma.operation_intents.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: query.organization_id,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...callerCursorArgs(query.cursor),
    })) as IntentRow[];
    const page = rows.slice(0, take);
    const effects = await this.prisma.operation_effects.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: query.organization_id,
        intent_ref: { in: page.map((r) => r.id) },
      },
      take: MAX_PAGE,
    });
    const byIntent = new Map(effects.map((e) => [e.intent_ref, e]));
    return {
      items: page.map((r) => toOperationView(r, byIntent.get(r.id) ?? null)),
      next_cursor:
        rows.length > take ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  /** Close an AWAITING/INDETERMINATE outcome by provider query only. */
  async reconcile(
    actor: ProviderOperationActor,
    id: string,
  ): Promise<ProviderOperationView> {
    const intent = await this.scoped(actor, id);
    await assertCapabilityInSchool(
      actor,
      this.grants,
      'finance.operation.reconcile',
      intent.organization_id,
    );
    const effect = await findEffect(this.prisma, intent);
    if (
      effect &&
      (intent.state === 'AWAITING_PROVIDER' || intent.state === 'INDETERMINATE')
    ) {
      const result = await this.adapter.query(
        dispatchRequestFor(intent, effect),
      );
      await applyProviderResult(
        {
          prisma: this.prisma,
          adapter: this.adapter,
          encryption: this.encryption,
        },
        intent,
        effect,
        result,
        actor.userId,
        'query',
      );
    }
    return toOperationView(intent, effect);
  }

  private scoped(
    actor: ProviderOperationActor,
    id: string,
  ): Promise<IntentRow> {
    return findScopedIntent(
      this.prisma,
      actor.tenantId,
      actor.scope.tenantWide ? 'tenant-wide' : actor.scope.organizationIds,
      id,
    );
  }
}
