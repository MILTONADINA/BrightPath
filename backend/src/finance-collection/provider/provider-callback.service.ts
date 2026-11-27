import { createHash } from 'node:crypto';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { VerifiedProviderEvent } from './provider-adapter.interface';
import type { ProviderOperationAdmission } from './provider-admission.register';
import {
  ProviderAdmissionService,
  PROVIDER_ROW,
} from './provider-admission.service';
import { writeProviderAudit } from './provider-audit.helper';
import {
  applyEvidence,
  classifyEvidence,
  findIntentForEvent,
} from './provider-callback-evidence.helper';

/** Callback bodies above this size are refused unread. */
export const PROVIDER_CALLBACK_MAX_BYTES = 64 * 1024;
const EXACT = /^(0|[1-9]\d{0,12})\.\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

type Headers = Readonly<Record<string, string | string[] | undefined>>;

/**
 * FR-023 / US-19.7: authenticated provider callback intake. Tenant, school and
 * account routing come from the admission register only. The adapter must
 * verify a signature over the exact raw bytes (shared-secret token schemes are
 * never wired). The replay guard is the unique (provider_account_ref,
 * provider_event_id); a duplicate with the same canonical digest is a no-op and
 * one with different bytes marks its intent disputed. Callback-before-response,
 * reordered, late and conflicting events are resolved by the evidence helper.
 * Every outcome returns the same generic acknowledgement; only an internal
 * failure answers 503 so the provider retries the same recorded event.
 */
@Injectable()
export class ProviderCallbackService {
  private readonly logger = new Logger('finance.provider.callback');

  constructor(
    private readonly prisma: PrismaService,
    private readonly admissions: ProviderAdmissionService,
  ) {}

  async receive(
    operationId: string,
    rawBody: unknown,
    headers: Headers,
  ): Promise<void> {
    if (
      !Buffer.isBuffer(rawBody) ||
      rawBody.length === 0 ||
      rawBody.length > PROVIDER_CALLBACK_MAX_BYTES
    ) {
      this.logger.warn('callback rejected reason=malformed');
      return;
    }
    const admitted = this.admissions.find(operationId, 'inbound_collection', [
      PROVIDER_ROW.CALLBACK,
    ]);
    if (!admitted) {
      this.logger.warn('callback rejected reason=not_admitted');
      return;
    }
    const { admission, adapter } = admitted;
    const verification = adapter.verifyCallback(rawBody, headers, admission);
    if (!verification.verified) {
      // Best effort: a forged request never turns into a retry signal.
      await this.auditRejection(admission, verification.reason_class).catch(
        () => this.logger.error('rejection audit failed reason=internal'),
      );
      return;
    }
    const digest = createHash('sha256').update(rawBody).digest('hex');
    const settleActive = this.admissions.rowActive(PROVIDER_ROW.SETTLE);
    try {
      await this.record(admission, verification.event, digest, settleActive);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return; // concurrent delivery of the same event: already recorded
      }
      this.logger.error('callback recording failed reason=internal');
      throw new ServiceUnavailableException('Try again later');
    }
  }

  private record(
    admission: ProviderOperationAdmission,
    event: VerifiedProviderEvent,
    digest: string,
    settleActive: boolean,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await lockFinanceTenantWriter(tx, admission.tenant_id);
      const prior = await tx.provider_evidence.findFirst({
        where: {
          // FR-001: the admitted account routes to exactly this tenant/school.
          tenant_id: admission.tenant_id,
          organization_id: admission.organization_id,
          provider_account_ref: admission.merchant_account_ref,
          provider_event_id: event.provider_event_id,
        },
      });
      const intent = await findIntentForEvent(tx, admission, event);
      if (prior) {
        if (prior.canonical_digest !== digest && intent) {
          await tx.provider_intents.updateMany({
            where: {
              id: intent.id,
              tenant_id: intent.tenant_id,
              organization_id: intent.organization_id,
            },
            data: {
              evidence_conflict: 'contradictory_evidence',
              updated_at: new Date(),
            },
          });
          await this.auditRejection(admission, 'replayed_event_conflict', tx);
        }
        return; // exact duplicate: the recorded event already resolved it
      }
      const verification = classifyEvidence(event, admission, intent);
      const evidence = await tx.provider_evidence.create({
        data: {
          tenant_id: admission.tenant_id,
          organization_id: admission.organization_id,
          catalogue_operation_id: admission.catalogue_operation_id,
          provider_account_ref: admission.merchant_account_ref,
          reported_account_ref: event.account_ref.slice(0, 120),
          provider_event_id: event.provider_event_id,
          provider_intent_id: intent?.id ?? null,
          canonical_digest: digest,
          verification,
          kind: event.status,
          reported_amount:
            event.amount && EXACT.test(event.amount)
              ? new Prisma.Decimal(event.amount)
              : null,
          reported_currency:
            event.currency && CURRENCY.test(event.currency)
              ? event.currency
              : null,
        },
      });
      await writeProviderAudit(tx, {
        tenantId: admission.tenant_id,
        organizationId: admission.organization_id,
        actorId: null,
        action:
          verification === 'verified'
            ? 'payment.evidence.accepted'
            : 'payment.evidence.rejected',
        resourceType: 'FinanceProviderEvidence',
        resourceId: evidence.id,
        reasonClass: verification === 'verified' ? undefined : verification,
      });
      await applyEvidence(
        tx,
        intent,
        evidence,
        verification,
        event.status,
        settleActive,
      );
    });
  }

  private async auditRejection(
    admission: ProviderOperationAdmission,
    reasonClass: string,
    tx: Prisma.TransactionClient = this.prisma,
  ) {
    this.logger.warn(`callback rejected reason=${reasonClass}`);
    await writeProviderAudit(tx, {
      tenantId: admission.tenant_id,
      organizationId: admission.organization_id,
      actorId: null,
      action: 'payment.evidence.rejected',
      resourceType: 'FinanceProviderEvidence',
      resourceId: null,
      reasonClass,
    });
  }
}
