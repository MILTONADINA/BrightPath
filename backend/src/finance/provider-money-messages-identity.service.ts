import { ForbiddenException, Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PROVIDER_OPERATION_GRANTS,
  type ProviderOperationGrantTable,
} from '../common/capabilities/provider-money-messages-identity.capabilities';
import type { SeparatedOperation } from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  PROVIDER_OPERATION_ADAPTER,
  type ProviderOperationAdapter,
} from './provider-operation-adapter';
import {
  CAPABILITY_FOR,
  type ProviderOperationActor,
  type ProviderOperationCommand,
  type ProviderOperationView,
  assertCapabilityInSchool,
  toOperationView,
} from './provider-money-messages-identity.helper';
import { submitProviderOperation } from './provider-operation-submit.helper';
import {
  PROVIDER_ENTITLEMENT_PORTS,
  type ProviderEntitlementPorts,
  dispatchOnce,
} from './provider-operation-dispatch.helper';
import {
  auditOperation,
  findEffect,
  findScopedIntent,
} from './provider-operation-store.helper';
import type {
  ProviderMandateCreateDto,
  ProviderOperationBaseDto,
  ProviderPayoutApproveDto,
  ProviderPayoutCreateDto,
  ProviderPromptCreateDto,
  ProviderTokenizationSessionDto,
} from './dto/provider-money-messages-identity.dto';

/**
 * Feature 75: mandate, payout, prompt and tokenization are each admitted as
 * their own exact operation. No live provider is bound (FR-010); the release
 * admission guard keeps every route unreachable in deployed runtimes and the
 * empty grant table (OWNER-GRANT-001) denies every caller until granted.
 */
@Injectable()
export class ProviderMoneyMessagesIdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    @Inject(PROVIDER_OPERATION_ADAPTER)
    private readonly adapter: ProviderOperationAdapter,
    @Inject(PROVIDER_OPERATION_GRANTS)
    private readonly grants: ProviderOperationGrantTable,
    @Optional()
    @Inject(PROVIDER_ENTITLEMENT_PORTS)
    private readonly entitlements?: ProviderEntitlementPorts,
  ) {}

  createMandate(actor: ProviderOperationActor, dto: ProviderMandateCreateDto) {
    return this.submit(actor, 'MANDATE', dto, {
      amountMinor: dto.amount_minor,
      currency: dto.currency,
      payerId: dto.payer_id,
      obligationRef: dto.obligation_ref ?? null,
    });
  }

  /** A payout is only REQUESTED here; a different approver dispatches it. */
  createPayout(actor: ProviderOperationActor, dto: ProviderPayoutCreateDto) {
    return this.submit(actor, 'PAYOUT', dto, {
      amountMinor: dto.amount_minor,
      currency: dto.currency,
      recipientRef: dto.recipient_ref,
    });
  }

  createPrompt(actor: ProviderOperationActor, dto: ProviderPromptCreateDto) {
    return this.submit(actor, 'PROMPT', dto, {
      amountMinor: dto.amount_minor,
      currency: dto.currency,
      payerId: dto.payer_id,
      obligationRef: dto.obligation_ref,
    });
  }

  startTokenization(
    actor: ProviderOperationActor,
    dto: ProviderTokenizationSessionDto,
  ) {
    return this.submit(actor, 'TOKENIZE', dto, { payerId: dto.payer_id });
  }

  async approvePayout(
    actor: ProviderOperationActor,
    id: string,
    _dto: ProviderPayoutApproveDto,
  ): Promise<ProviderOperationView> {
    const scope = actor.scope.tenantWide ? 'tenant-wide' : actor.scope.organizationIds;
    const intent = await findScopedIntent(this.prisma, actor.tenantId, scope, id);
    if (intent.operation !== 'PAYOUT') {
      throw new DomainException(ErrorCode.PROVIDER_OPERATION_NOT_FOUND, 'Operation not found');
    }
    assertCapabilityInSchool(actor, this.grants, 'finance.payout.approve', intent.organization_id);
    if (intent.requested_by === actor.userId) {
      throw new ForbiddenException('The preparer of a payout cannot approve it');
    }
    const effect = await findEffect(this.prisma, intent);
    if (!effect) {
      throw new DomainException(ErrorCode.PROVIDER_OPERATION_NOT_FOUND, 'Operation not found');
    }
    if (intent.state === 'REQUESTED' && intent.approved_by === null) {
      const marked = await this.prisma.operation_intents.updateMany({
        where: {
          id: intent.id,
          tenant_id: intent.tenant_id,
          organization_id: intent.organization_id,
          approved_by: null,
        },
        data: { approved_by: actor.userId },
      });
      if (marked.count === 1) {
        intent.approved_by = actor.userId;
        await auditOperation(this.prisma, {
          tenantId: intent.tenant_id,
          organizationId: intent.organization_id,
          actorId: actor.userId,
          action: 'payout.approved',
          intentRef: intent.id,
          operation: 'PAYOUT',
          decisionId: intent.decision_id,
          outcome: 'APPROVED',
        });
        // Delayed effect: dispatchOnce re-derives authority first (FR-014).
        await dispatchOnce(this.deps(), intent, effect, actor.userId, new Date());
      }
    }
    return toOperationView(intent, effect);
  }

  private async submit(
    actor: ProviderOperationActor,
    operation: SeparatedOperation,
    dto: ProviderOperationBaseDto,
    money: Partial<
      Pick<
        ProviderOperationCommand,
        'amountMinor' | 'currency' | 'payerId' | 'recipientRef' | 'obligationRef'
      >
    >,
  ): Promise<ProviderOperationView> {
    assertCapabilityInSchool(actor, this.grants, CAPABILITY_FOR[operation], dto.organization_id);
    const command: ProviderOperationCommand = {
      operation,
      intentId: dto.intent_id,
      organizationId: dto.organization_id,
      provider: dto.provider,
      accountRef: dto.account_ref,
      environment: dto.environment,
      country: dto.country,
      amountMinor: money.amountMinor ?? null,
      currency: money.currency ?? null,
      payerId: money.payerId ?? null,
      recipientRef: money.recipientRef ?? null,
      obligationRef: money.obligationRef ?? null,
    };
    const now = new Date();
    const { intent, effect, replayed } = await submitProviderOperation(
      this.prisma,
      actor,
      command,
      now,
    );
    // Replays never dispatch a second time; a REQUESTED replay retries the
    // conditional claim, which only one request can win (marker before effect).
    if (operation === 'PAYOUT' || (replayed && intent.state !== 'REQUESTED')) {
      return toOperationView(intent, effect);
    }
    const { hostedEntryRef } = await dispatchOnce(this.deps(), intent, effect, actor.userId, now);
    return toOperationView(
      intent,
      effect,
      operation === 'TOKENIZE' ? hostedEntryRef : undefined,
    );
  }

  private deps() {
    return {
      prisma: this.prisma,
      adapter: this.adapter,
      encryption: this.encryption,
      entitlements: this.entitlements,
    };
  }
}
