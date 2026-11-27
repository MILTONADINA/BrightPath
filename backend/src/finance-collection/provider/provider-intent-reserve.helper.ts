import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameCurrency,
  assertSameIntent,
} from '../finance-collection-intent.helper';
import type { ProviderOperationAdmission } from './provider-admission.register';
import { writeProviderAudit } from './provider-audit.helper';
import {
  findIntentReplay,
  loadProviderObligation,
  type ProviderIntentRow,
} from './provider-intent-ledger.helper';

export interface ReserveArgs {
  tenantId: string;
  scope: ActorOrganizationScope;
  actorId: string;
  intentId: string;
  invoiceId: string;
  idempotencyKey: string;
  digest: string;
  admission: ProviderOperationAdmission;
}

/**
 * Reserve exactly once (FR-025). Under the tenant finance writer lock: a
 * replay of the same intent with the same digest returns the stored row; a
 * different digest is a conflict. Otherwise the obligation (in the
 * admission's school only) must be open, in the admission's currency and have
 * headroom; the reservation takes that exact headroom, so a concurrent second
 * initiation sees none left. The audit fact commits with the row.
 */
export async function reserveProviderIntent(
  prisma: PrismaService,
  args: ReserveArgs,
): Promise<ProviderIntentRow> {
  const { tenantId, admission } = args;
  try {
    return await prisma.$transaction(async (tx) => {
      await lockFinanceTenantWriter(tx, tenantId);
      const replay = await findIntentReplay(
        tx,
        tenantId,
        args.scope,
        args.intentId,
      );
      if (replay) {
        assertSameIntent(replay.semantic_digest, args.digest);
        return replay;
      }
      const obligation = await loadProviderObligation(tx, {
        tenantId,
        invoiceId: args.invoiceId,
        scope: {
          tenantWide: false,
          organizationIds: [admission.organization_id],
        },
      });
      assertSameCurrency(obligation.currency, admission.currency);
      if (obligation.headroom.lte(0)) {
        throw new DomainException(
          ErrorCode.FINANCE_HEADROOM_EXCEEDED,
          'This obligation has no remaining value to collect',
        );
      }
      const row = await tx.provider_intents.create({
        data: {
          tenant_id: tenantId,
          organization_id: obligation.organizationId,
          catalogue_operation_id: admission.catalogue_operation_id,
          operation_kind: admission.kind,
          provider_account_ref: admission.merchant_account_ref,
          mode: admission.mode,
          invoice_id: obligation.id,
          payer_student_id: obligation.studentId,
          intent_id: args.intentId,
          idempotency_key: args.idempotencyKey,
          semantic_digest: args.digest,
          effect_id: randomUUID(),
          state: 'reserved',
          reserved_amount: obligation.headroom,
          currency: admission.currency,
          requested_by: args.actorId,
        },
      });
      await writeProviderAudit(tx, {
        tenantId,
        organizationId: row.organization_id,
        actorId: args.actorId,
        action: 'payment.intent.reserved',
        resourceType: 'FinanceProviderIntent',
        resourceId: row.id,
      });
      return row;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        message: 'This intent or idempotency key was already used',
      });
    }
    throw error;
  }
}
