import { Injectable, Logger } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { FinanceCollectionCapabilityService } from '../finance-collection-capability.service';
import { semanticDigest } from '../finance-collection-intent.helper';
import type { FinanceCollectionProviderIntentDto } from './dto/finance-collection-provider.dto';
import {
  ProviderAdmissionService,
  PROVIDER_ROW,
  type AdmittedOperation,
} from './provider-admission.service';
import {
  callAdapterOnce,
  claimDispatch,
  recordDispatchOutcome,
  releaseUndispatched,
} from './provider-intent-dispatch.helper';
import {
  loadIntentInScope,
  toIntentResponse,
  type ProviderIntentRow,
} from './provider-intent-ledger.helper';
import { reserveProviderIntent } from './provider-intent-reserve.helper';
import { refuseCardOrCredential } from './provider-sensitive-data.helper';

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{8,255}$/;

/**
 * FR-025 / US-19.6: reserve and initiate one provider payment with
 * ZERO_OR_ONE charge-effect cardinality. Amount (the obligation's exact
 * remaining headroom), currency, merchant account and callback identity
 * (`effect_id`) are server-derived. The reservation commits before any
 * provider contact; the single dispatch is claimed write-ahead; payer/school
 * authority and the admission are revalidated immediately before the adapter
 * call. A lost response or timeout leaves the intent indeterminate with its
 * reservation held, and a retry returns that same effect, never a new charge.
 */
@Injectable()
export class ProviderIntentService {
  private readonly logger = new Logger('finance.provider.intent');

  constructor(
    private readonly prisma: PrismaService,
    private readonly admissions: ProviderAdmissionService,
    private readonly capability: FinanceCollectionCapabilityService,
  ) {}

  async initiate(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    idempotencyKey: string | undefined,
    dto: FinanceCollectionProviderIntentDto,
  ) {
    refuseCardOrCredential(dto);
    if (!idempotencyKey || !IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'An Idempotency-Key header is required',
      );
    }
    const admitted = this.requireAdmittedFor(tenantId, scope, dto);
    const { admission } = admitted;
    const digest = semanticDigest('finance.provider.initiate', {
      catalogue_operation_id: admission.catalogue_operation_id,
      invoice_id: dto.invoice_id,
      actor_id: actorId,
      organization_id: admission.organization_id,
      provider_account_ref: admission.merchant_account_ref,
      idempotency_key: idempotencyKey,
    });
    const row = await reserveProviderIntent(this.prisma, {
      tenantId,
      scope,
      actorId,
      intentId: dto.intent_id,
      invoiceId: dto.invoice_id,
      idempotencyKey,
      digest,
      admission,
    });
    if (row.state === 'reserved' && !row.dispatched_at) {
      await this.dispatch(row, actorId);
    }
    const current = await loadIntentInScope(
      this.prisma,
      tenantId,
      scope,
      row.id,
    );
    return toIntentResponse(current);
  }

  /** Read one intent's explicit state; never a client-trusted amount. */
  async read(tenantId: string, scope: ActorOrganizationScope, id: string) {
    const row = await loadIntentInScope(this.prisma, tenantId, scope, id);
    return toIntentResponse(row);
  }

  private requireAdmittedFor(
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: FinanceCollectionProviderIntentDto,
  ): AdmittedOperation {
    const admitted = this.admissions.require(
      dto.catalogue_operation_id,
      'inbound_collection',
      [PROVIDER_ROW.INITIATE],
    );
    const { admission } = admitted;
    if (
      admission.tenant_id !== tenantId ||
      !scope.organizationIds.includes(admission.organization_id)
    ) {
      // Uniform with "not admitted": another tenant's or school's account is
      // never revealed to this caller.
      throw new DomainException(
        ErrorCode.FINANCE_PROVIDER_NOT_ADMITTED,
        'This provider operation is not available',
      );
    }
    return admitted;
  }

  /** Revalidate, claim once, call once, record the outcome without success. */
  private async dispatch(row: ProviderIntentRow, actorId: string) {
    const schools = await this.capability.organizationsWith(
      row.tenant_id,
      actorId,
      'finance.provider.initiate',
    );
    const stillAdmitted = this.admissions.find(
      row.catalogue_operation_id,
      'inbound_collection',
      [PROVIDER_ROW.INITIATE],
    );
    if (
      !schools.includes(row.organization_id) ||
      stillAdmitted?.admission.merchant_account_ref !== row.provider_account_ref
    ) {
      await releaseUndispatched(this.prisma, row, actorId);
      return;
    }
    if (!(await claimDispatch(this.prisma, row, actorId))) return;
    const outcome = await callAdapterOnce(
      stillAdmitted.adapter,
      stillAdmitted.admission,
      row,
    );
    if (outcome.kind === 'unknown') {
      this.logger.warn('provider outcome unknown; intent stays indeterminate');
    }
    await recordDispatchOutcome(this.prisma, row, actorId, outcome);
  }
}
