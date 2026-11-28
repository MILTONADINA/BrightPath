import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  MANDATE_ENTITLEMENT_CHECKER,
  type MandateEntitlementChecker,
  type MandateEntitlementStatus,
  UnresolvedMandateEntitlementChecker,
  entitlementDenialException,
  mandateEntitlementDenial,
} from './provider-operation-reservation.helper';
import {
  type IntentRow,
  auditOperation,
  findEffect,
} from './provider-operation-store.helper';
import { ProviderMandateRevoker } from './provider-mandate-revoke.helper';

/**
 * Feature 75 edge case (FR-014, BP-BLUEPRINT-0450-MANDATE-001): "Mandate
 * created, then the school's entitlement lapses: no new debit; the mandate
 * enters a revocation path."
 *
 * Before ANY mandate-backed effect (the mandate's own dispatch and every
 * later debit that relies on a standing mandate) the school's entitlement is
 * re-checked. `current` allows; `unresolved` denies before effect without
 * revoking (missing evidence is not proof of a lapse); `lapsed` denies before
 * effect and moves a standing mandate onto the existing provider-confirmed
 * revocation path in `ProviderMandateRevoker`.
 *
 * OPEN QUESTION: the spec and BLUEPRINT.md section 3.6 say entitlement is
 * live server-authoritative state but name no source for a SCHOOL's mandate
 * entitlement (SaaS subscription, fee-collection capability, the obligation
 * itself?) and BLUEPRINT 3.6 states no entitlement implementation exists. The
 * production binding therefore answers `unresolved` (deny, fail closed) until
 * an approved source is bound to `MANDATE_ENTITLEMENT_CHECKER`.
 */
export {
  MANDATE_ENTITLEMENT_CHECKER,
  type MandateEntitlementChecker,
  type MandateEntitlementStatus,
  UnresolvedMandateEntitlementChecker,
  entitlementDenialException,
  mandateEntitlementDenial,
};

export type MandateBackedEffectVerdict = {
  readonly outcome: 'allow';
  readonly mandateId: string;
};

/**
 * Gate every debit that relies on a standing (SUCCEEDED) mandate. Callers run
 * this before building any provider request; a throw means no debit.
 */
@Injectable()
export class ProviderMandateLapseGuard {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MANDATE_ENTITLEMENT_CHECKER)
    private readonly checker: MandateEntitlementChecker,
    private readonly revoker: ProviderMandateRevoker,
  ) {}

  async assertMandateBackedEffect(
    tenantId: string,
    organizationId: string,
    mandateId: string,
    now: Date = new Date(),
  ): Promise<MandateBackedEffectVerdict> {
    const mandate: IntentRow | null =
      await this.prisma.operation_intents.findFirst({
        where: {
          id: mandateId,
          tenant_id: tenantId,
          organization_id: organizationId,
        },
      });
    if (!mandate || mandate.operation !== 'MANDATE') {
      throw new DomainException(
        ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
        'Operation not found',
      );
    }
    if (mandate.state !== 'SUCCEEDED') {
      // A revoked, failed or not-yet-confirmed mandate backs no debit.
      await this.audit(
        mandate,
        'operation.admission.denied',
        `mandate_${mandate.state.toLowerCase()}`,
      );
      throw new DomainException(
        ErrorCode.PROVIDER_OPERATION_STATE_INVALID,
        'This mandate is not standing and cannot back a debit',
      );
    }
    const status = await this.checker.check(this.prisma, mandate, now);
    const denial = mandateEntitlementDenial(status);
    if (denial === null) return { outcome: 'allow', mandateId: mandate.id };
    await this.audit(mandate, 'operation.admission.denied', denial);
    if (status.status === 'lapsed') {
      const effect = await findEffect(this.prisma, mandate);
      if (effect) await this.revoker.revokeForEntitlementLapse(mandate, effect);
    }
    throw entitlementDenialException(denial);
  }

  private audit(
    mandate: IntentRow,
    action: string,
    outcome: string,
  ): Promise<unknown> {
    return auditOperation(this.prisma, {
      tenantId: mandate.tenant_id,
      organizationId: mandate.organization_id,
      actorId: null,
      action,
      intentRef: mandate.id,
      operation: 'MANDATE',
      decisionId: mandate.decision_id,
      outcome,
    });
  }
}
