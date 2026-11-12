import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PROVIDER_OPERATION_GRANTS,
  type ProviderOperationGrantTable,
} from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  type OperationState,
  canTransition,
  providerResultMatchesDecision,
  revalidateBeforeDelayedEffect,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { containsCardNumberDeep } from '../common/provider-card-canary.helper';
import {
  type ProviderOperationActor,
  type ProviderOperationView,
  admissionRequest,
  assertCapabilityInSchool,
  commandFromIntent,
  denialException,
  toOperationView,
} from './provider-money-messages-identity.helper';
import {
  PROVIDER_OPERATION_ADAPTER,
  type ProviderDispatchRequest,
  type ProviderDispatchResult,
  type ProviderOperationAdapter,
} from './provider-operation-adapter';
import {
  type EffectRow,
  type IntentRow,
  type ProviderOperationDb,
  findEffect,
  findScopedIntent,
  loadExactDecisions,
  transitionOperation,
} from './provider-operation-store.helper';
import { dispatchRequestFor } from './provider-operation-dispatch.helper';
import { recordOperationRecordStatus } from './provider-operation-records.helper';
import type { ProviderMandateRevokeDto } from './dto/provider-mandate-revoke.dto';

/**
 * Optional adapter seam for revoking a standing mandate at the provider. The
 * production `NoLiveProviderAdapter` does not implement it (FR-010, O-19-3),
 * so in every deployed runtime a revoke is never confirmed and the mandate
 * keeps its SUCCEEDED state: we never record REVOKED for a debit the provider
 * has not confirmed stopped. The request carries our effect id as the
 * provider idempotency key, so a repeated revoke is a provider-side no-op.
 */
export interface ProviderMandateRevokeAdapter {
  revokeMandate(request: ProviderDispatchRequest): Promise<ProviderDispatchResult>;
}

export const supportsMandateRevoke = (
  adapter: ProviderOperationAdapter,
): adapter is ProviderOperationAdapter & ProviderMandateRevokeAdapter =>
  typeof (adapter as Partial<ProviderMandateRevokeAdapter>).revokeMandate === 'function';

const NOT_SENT: ProviderDispatchResult = {
  outcome: 'NOT_SENT',
  providerRef: null,
  accountRef: null,
  currency: null,
};

const notFound = (): DomainException =>
  new DomainException(ErrorCode.PROVIDER_OPERATION_NOT_FOUND, 'Operation not found');

/**
 * Feature 75 mandate revocation (SUCCEEDED -> REVOKED, the only transition the
 * MANDATE machine allows out of SUCCEEDED). Order of checks:
 * 1. tenant + school scoped lookup; another tenant's or school's id, or a
 *    non-mandate id, answers the same 404 as an absent id;
 * 2. exact capability `finance.mandate.revoke` in the mandate's school
 *    (deny-by-default, OWNER-GRANT-001);
 * 3. an already REVOKED mandate replays its current view with no effect;
 *    any other non-revocable state is 409 STATE_INVALID (canTransition);
 * 4. FR-014: authority re-derived from current decisions before the delayed
 *    provider effect; a stale/revoked/re-issued decision denies before effect;
 * 5. only a provider-confirmed revoke moves the record; the transition row,
 *    the mandate status and the `mandate.revoked` audit share one transaction.
 */
@Injectable()
export class ProviderMandateRevoker {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PROVIDER_OPERATION_ADAPTER)
    private readonly adapter: ProviderOperationAdapter,
    @Inject(PROVIDER_OPERATION_GRANTS)
    private readonly grants: ProviderOperationGrantTable,
  ) {}

  async revoke(
    actor: ProviderOperationActor,
    id: string,
    dto: ProviderMandateRevokeDto,
  ): Promise<ProviderOperationView> {
    const scope = actor.scope.tenantWide ? 'tenant-wide' : actor.scope.organizationIds;
    const intent = await findScopedIntent(this.prisma, actor.tenantId, scope, id);
    if (intent.operation !== 'MANDATE') throw notFound();
    assertCapabilityInSchool(actor, this.grants, 'finance.mandate.revoke', intent.organization_id);
    const effect = await findEffect(this.prisma, intent);
    if (!effect) throw notFound();
    if (intent.state === 'REVOKED') return toOperationView(intent, effect);
    const from = intent.state as OperationState;
    if (!canTransition('MANDATE', from, 'REVOKED')) {
      throw new DomainException(
        ErrorCode.PROVIDER_OPERATION_STATE_INVALID,
        `A mandate in state ${from} cannot be revoked`,
      );
    }

    const decisions = await loadExactDecisions(
      this.prisma,
      intent.tenant_id,
      intent.organization_id,
      'MONEY',
      'MANDATE',
    );
    const verdict = revalidateBeforeDelayedEffect(
      admissionRequest(intent.tenant_id, commandFromIntent(intent)),
      intent.decision_id,
      decisions,
      new Date(),
    );
    if (verdict.outcome === 'deny') {
      await this.audit(this.prisma, intent, actor, dto, 'operation.admission.denied', verdict.reason);
      throw denialException(verdict.reason);
    }

    const result = await this.sendRevoke(dispatchRequestFor(intent, effect));
    if (result.outcome === 'THROTTLED') {
      await this.audit(this.prisma, intent, actor, dto, 'mandate.revoked', 'THROTTLED');
      throw new DomainException(
        ErrorCode.PROVIDER_THROTTLED,
        'The provider is throttling requests; retry the revocation later',
      );
    }
    if (result.outcome !== 'SUCCEEDED') {
      await this.audit(this.prisma, intent, actor, dto, 'mandate.revoked', 'NOT_CONFIRMED');
      throw new DomainException(
        ErrorCode.PROVIDER_REVOKE_UNCONFIRMED,
        'The provider has not confirmed the revocation; the mandate is still active',
        { retryable: true },
      );
    }
    if (
      containsCardNumberDeep(result) ||
      !providerResultMatchesDecision(
        { accountRef: intent.account_ref, currency: intent.currency },
        { accountRef: result.accountRef ?? '', currency: result.currency },
      )
    ) {
      await this.audit(this.prisma, intent, actor, dto, 'operation.quarantined', 'REVOKE_MISMATCH');
      throw denialException('provider_account_mismatch');
    }

    const moved = await this.prisma.$transaction(async (tx) => {
      const won = await transitionOperation(tx, intent, effect, 'REVOKED', {
        actorId: actor.userId,
      });
      if (!won) return false;
      await recordOperationRecordStatus(tx, intent);
      await this.audit(tx, intent, actor, dto, 'mandate.revoked', 'REVOKED');
      return true;
    });
    if (!moved) return this.afterLostRace(actor, intent, effect);
    return toOperationView(intent, effect);
  }

  /** A provider error or post-send timeout is an UNCONFIRMED revoke, never a success. */
  private async sendRevoke(request: ProviderDispatchRequest): Promise<ProviderDispatchResult> {
    if (!supportsMandateRevoke(this.adapter)) return NOT_SENT;
    try {
      return await this.adapter.revokeMandate(request);
    } catch {
      return { ...NOT_SENT, outcome: 'TIMEOUT_AFTER_SEND' };
    }
  }

  /** A concurrent request moved the mandate first: reload, never write twice. */
  private async afterLostRace(
    actor: ProviderOperationActor,
    intent: IntentRow,
    effect: EffectRow,
  ): Promise<ProviderOperationView> {
    const current = await findScopedIntent(
      this.prisma,
      actor.tenantId,
      [intent.organization_id],
      intent.id,
    );
    if (current.state === 'REVOKED') {
      return toOperationView(current, (await findEffect(this.prisma, current)) ?? effect);
    }
    throw new DomainException(
      ErrorCode.PROVIDER_OPERATION_STATE_INVALID,
      'The mandate changed elsewhere; reload it and try again',
    );
  }

  /** Audit fact without payload; the revoke intent id is the correlation id. */
  private audit(
    db: ProviderOperationDb,
    intent: IntentRow,
    actor: ProviderOperationActor,
    dto: ProviderMandateRevokeDto,
    action: string,
    outcome: string,
  ): Promise<unknown> {
    return db.audit_logs.create({
      data: {
        tenant_id: intent.tenant_id,
        school_id: intent.organization_id,
        user_id: actor.userId,
        action,
        resource_type: 'provider_operation',
        resource_id: intent.id,
        status: outcome,
        changes: {
          operation: 'MANDATE',
          decision_id: intent.decision_id,
          revoke_intent_id: dto.intent_id,
        },
      },
    });
  }
}
