import { Inject, Injectable } from '@nestjs/common';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  CLINICAL_BILLING_CATALOG_PORT,
  CLINICAL_BILLING_DISPATCH_PORT,
  CLINICAL_BILLING_PAYER_PORT,
  UnconfiguredBillingDispatch,
  type BillingCatalogPort,
  type BillingDispatchPort,
  type BillingPayerPort,
} from './clinical-billing.ports';
import {
  dispatchObligationOnce,
  hasUnreconciledObligation,
  recordObligationDispatch,
} from './clinical-billing-dispatch.helper';
import {
  assertBillingReplay,
  obligationDigest,
  toObligationResult,
  type ObligationRow,
} from './clinical-billing.helper';
import {
  decideObligationItem,
  decideObligationPayer,
  decideObligationRepeat,
  refusalException,
} from '../common/graph-clinical-policy-helper';
import { CreateClinicalObligationDto } from './dto/clinical-billing.dto';

/**
 * US-07.8 / FR-008 (BP-HEALTH-BILLING-001): a financial obligation is created only
 * for an approved clinical service item, currency and payer. The obligation is a
 * financial record with minimum fields; it never carries diagnosis or treatment
 * and never proves clinical outcome. Nothing is charged by completing an encounter.
 */
@Injectable()
export class ClinicalBillingService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLINICAL_BILLING_CATALOG_PORT)
    private readonly catalog: BillingCatalogPort,
    @Inject(CLINICAL_BILLING_PAYER_PORT)
    private readonly payers: BillingPayerPort,
    @Inject(CLINICAL_BILLING_DISPATCH_PORT)
    private readonly dispatch: BillingDispatchPort = new UnconfiguredBillingDispatch(),
  ) {}

  async createObligation(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    dto: CreateClinicalObligationDto,
  ) {
    const learner = await this.prisma.students.findFirst({
      where: { id: dto.learner_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    // Unknown learner and learner outside the actor school answer one body.
    if (!learner || !scopeCoversOrganization(scope, learner.organization_id)) {
      throw new NotFoundException('Learner not found');
    }
    const encounter = await this.prisma.clinic_visits.findFirst({
      where: {
        id: dto.encounter_id,
        tenant_id: tenantId,
        student_id: learner.id,
        deleted_at: null,
        restricted_at: null,
      },
      select: { id: true, organization_id: true },
    });
    if (
      !encounter ||
      !scopeCoversOrganization(scope, encounter.organization_id)
    ) {
      throw new NotFoundException('Encounter not found');
    }
    const organizationId = learner.organization_id;
    const digest = obligationDigest(
      { tenantId, organizationId, actorId, intentId: dto.intent_id },
      learner.id,
      encounter.id,
      dto,
    );
    const prior = await this.findByIntent(tenantId, scope, dto.intent_id);
    if (prior) {
      assertBillingReplay(prior, digest);
      return toObligationResult(prior, true);
    }
    const refusedItem = decideObligationItem({
      approvedItem: await this.catalog.isApprovedItem({
        tenantId,
        organizationId,
        serviceItemRef: dto.service_item_ref,
        currencyCode: dto.currency_code,
      }),
    });
    if (refusedItem) throw refusalException(refusedItem);
    const refusedPayer = decideObligationPayer({
      payerAuthorised: await this.payers.payerHasAuthority({
        tenantId,
        organizationId,
        payerRef: dto.payer_ref,
      }),
    });
    if (refusedPayer) throw refusalException(refusedPayer);
    const refusedRepeat = decideObligationRepeat({
      unreconciledPrior: await hasUnreconciledObligation(this.prisma, {
        tenantId,
        organizationId,
        learnerId: learner.id,
        encounterId: encounter.id,
        serviceItemRef: dto.service_item_ref,
      }),
    });
    if (refusedRepeat) throw refusalException(refusedRepeat);
    let row: ObligationRow;
    try {
      // Persist first (pending) so a lost dispatch response is never unrecorded.
      row = await this.prisma.clinical_service_obligations.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          learner_id: learner.id,
          encounter_id: encounter.id,
          creator_actor_id: actorId,
          intent_id: dto.intent_id,
          service_item_ref: dto.service_item_ref,
          currency_code: dto.currency_code,
          amount: new Prisma.Decimal(dto.amount),
          payer_ref: dto.payer_ref,
          dispatch_state: 'pending',
          effect_digest: digest,
        },
      });
    } catch (err) {
      // Lost race on the tenant+intent unique key: the other writer's row wins.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'This intent id was used for a different obligation',
        );
      }
      throw err;
    }
    const state = await dispatchObligationOnce(this.dispatch, {
      tenantId,
      organizationId,
      obligationId: row.id,
      intentId: dto.intent_id,
    });
    await recordObligationDispatch(
      this.prisma,
      tenantId,
      organizationId,
      row.id,
      state,
    );
    return toObligationResult({ ...row, dispatch_state: state }, false);
  }

  private async findByIntent(
    tenantId: string,
    scope: ActorOrganizationScope,
    intentId: string,
  ): Promise<ObligationRow | null> {
    const prior = await this.prisma.clinical_service_obligations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (prior && !scopeCoversOrganization(scope, prior.organization_id)) {
      throw new NotFoundException('Encounter not found');
    }
    return prior;
  }
}
