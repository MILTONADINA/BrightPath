import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  FinanceCollectionProviderReconcileDto,
  FinanceCollectionProviderReconcileListQueryDto,
  FinanceCollectionProviderReconcileResultDto,
} from './dto/provider-reconcile.dto';
import {
  ProviderAdmissionService,
  PROVIDER_ROW,
  type AdmittedOperation,
} from './provider-admission.service';
import { loadIntentInScope } from './provider-intent-ledger.helper';
import {
  decorateIntents,
  isConclusive,
  listReconcileIntents,
  queryStatusOnce,
  recordStatusEvidenceInTx,
  resolveFromRecordedEvidenceInTx,
  writeReconcileAudit,
  type ReconcileIntentRow,
  type StatusOutcome,
} from './provider-reconcile.helper';

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{8,255}$/;
type Db = Prisma.TransactionClient | PrismaService;

/**
 * FR-026 / US-19.8 (BP-PAYMENT-RECONCILE-001): reconcile one indeterminate
 * provider intent to a conclusive or still-indeterminate state.
 *
 * - Never initiates: the adapter's `initiate` is never called here, so no new
 *   charge can be created, whatever the retry, timeout or revocation history.
 * - Only authenticated status resolves: an adapter status answer (recorded as
 *   evidence under the callback replay guard) or evidence already recorded
 *   from authenticated callbacks. The request body carries no status.
 * - The reservation is released only by authenticated failure; success and
 *   failure together, or any recorded conflict, keep the intent quarantined
 *   and reserved. A settled fact is created once per intent.
 * - Authority is the narrow `finance.provider.reconcile` capability, checked
 *   by the guard; it is independent of `finance.provider.initiate`, so a
 *   revoked initiator's intent can still be resolved, while new initiation
 *   stays denied. No grant exists (OWNER-GRANT-001) and no live adapter
 *   exists, so the default result is still-indeterminate.
 */
@Injectable()
export class ProviderReconcileService {
  private readonly logger = new Logger('finance.provider.reconcile');

  constructor(
    private readonly prisma: PrismaService,
    private readonly admissions: ProviderAdmissionService,
  ) {}

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceCollectionProviderReconcileListQueryDto,
  ) {
    return listReconcileIntents(this.prisma, tenantId, scope, query);
  }

  async reconcile(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    id: string,
    idempotencyKey: string | undefined,
    _dto: FinanceCollectionProviderReconcileDto,
  ): Promise<FinanceCollectionProviderReconcileResultDto> {
    if (!idempotencyKey || !IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'An Idempotency-Key header is required',
      );
    }
    // Defence in depth behind the applicability guard (deny by default).
    if (!this.admissions.rowActive(PROVIDER_ROW.RECONCILE)) {
      throw new DomainException(
        ErrorCode.FINANCE_PROVIDER_NOT_ADMITTED,
        'This provider operation is not available',
      );
    }
    const before = await this.reload(this.prisma, tenantId, scope, id);
    const admitted = this.admittedFor(before);
    const status = await this.askProvider(before, admitted);
    const settleActive = this.admissions.rowActive(PROVIDER_ROW.SETTLE);
    try {
      await this.prisma.$transaction(async (tx) => {
        await lockFinanceTenantWriter(tx, tenantId);
        let row = await this.reload(tx, tenantId, scope, id);
        if (status.kind === 'event' && admitted && this.open(row)) {
          await recordStatusEvidenceInTx(
            tx,
            admitted.admission,
            row,
            status.event,
            status.digest,
            settleActive,
          );
          row = await this.reload(tx, tenantId, scope, id);
        }
        if (this.open(row)) {
          await resolveFromRecordedEvidenceInTx(tx, row, settleActive, actorId);
          row = await this.reload(tx, tenantId, scope, id);
        }
        await writeReconcileAudit(tx, row, actorId);
      });
    } catch (error) {
      // A concurrent callback recorded the same provider event first; it
      // resolved the intent once. Report the state it left.
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      ) {
        throw error;
      }
      this.logger.warn(
        'reconcile raced a recorded event; reporting current state',
      );
    }
    const after = await this.reload(this.prisma, tenantId, scope, id);
    if (!isConclusive(after)) {
      this.logger.log(
        `reconcile outcome=still_indeterminate state=${after.state}`,
      );
    }
    const [intent] = await decorateIntents(
      this.prisma,
      tenantId,
      [after.organization_id],
      [after],
    );
    return { intent, conclusive: isConclusive(after) };
  }

  private open(row: ReconcileIntentRow): boolean {
    return row.state === 'indeterminate' && row.evidence_conflict === null;
  }

  private async reload(
    db: Db,
    tenantId: string,
    scope: ActorOrganizationScope,
    id: string,
  ): Promise<ReconcileIntentRow> {
    const tx = db as Prisma.TransactionClient;
    return (await loadIntentInScope(
      tx,
      tenantId,
      scope,
      id,
    )) as ReconcileIntentRow;
  }

  /**
   * The admission that routed the original intent, still bound to the same
   * tenant, school and merchant account. A removed or disabled admission
   * yields none: the intent then stays indeterminate except for evidence
   * already recorded.
   */
  private admittedFor(row: ReconcileIntentRow): AdmittedOperation | undefined {
    const admitted = this.admissions.find(
      row.catalogue_operation_id,
      'inbound_collection',
      [],
    );
    if (
      !admitted ||
      admitted.admission.tenant_id !== row.tenant_id ||
      admitted.admission.organization_id !== row.organization_id ||
      admitted.admission.merchant_account_ref !== row.provider_account_ref
    ) {
      return undefined;
    }
    return admitted;
  }

  /** One bounded authenticated status query; never an initiation. */
  private askProvider(
    row: ReconcileIntentRow,
    admitted: AdmittedOperation | undefined,
  ): Promise<StatusOutcome> {
    if (!admitted || !this.open(row)) {
      return Promise.resolve({ kind: 'unknown' });
    }
    return queryStatusOnce(admitted.adapter, admitted.admission, row);
  }
}
