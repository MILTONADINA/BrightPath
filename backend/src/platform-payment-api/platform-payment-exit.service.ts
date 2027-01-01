import { Injectable, Logger } from '@nestjs/common';
import { assertHeldExit } from '../platform-payments/platform-payment-held-exit';
import { refuse } from '../platform-payments/platform-payment-helper';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import type { PlatformExitKind } from './platform-payment-exits.ports';
import { PlatformPaymentComposition } from './platform-payment-composition';
import { mappingRefusals } from './platform-payment-refusal.helper';

/** Feature 93 H-1..H-7: two platform operators give a held payment its exit. */
@Injectable()
export class PlatformPaymentExitService {
  private readonly logger = new Logger(PlatformPaymentExitService.name);

  constructor(
    private readonly composition: PlatformPaymentComposition,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  private get exits() {
    return this.composition.stores.exits;
  }

  async draft(
    operatorId: string,
    paymentId: string,
    input: { exit: PlatformExitKind; invoice_id?: string; reason: string },
  ) {
    const exitId = await mappingRefusals(() =>
      this.exits.draft(
        paymentId,
        input.exit,
        input.exit === 'apply' ? (input.invoice_id ?? null) : null,
        input.reason,
        operatorId.toLowerCase(),
      ),
    );
    return { exit_id: exitId };
  }

  /** The rule is checked here and again, under lock, by the database. */
  async approve(operatorId: string, exitId: string) {
    const approver = operatorId.toLowerCase();
    const tenantId = await mappingRefusals(async () => {
      const draft = await this.exits.find(exitId);
      if (!draft) return refuse('PLATFORM_PAYMENT_NOT_FOUND');
      const key = {
        paymentId: draft.payment_id,
        tenantId: draft.tenant_id,
        schoolId: draft.school_id,
      };
      const facts = (await this.exits.facts([key])).get(draft.payment_id);
      const row = this.composition.ledger.project(
        key,
        (await this.composition.stores.reads.journals([key])).get(
          draft.payment_id,
        ) ?? [],
      );
      const { currency, amountMinor } = row.expected;
      const invoice = facts?.invoices.find(
        (open) => open.invoice_id === draft.invoice_id,
      );
      assertHeldExit(
        {
          tenantId: draft.tenant_id,
          currency,
          amountMinor,
          held: !!facts?.offer,
        },
        {
          draftedBy: draft.drafted_by.toLowerCase(),
          reason: draft.reason,
          ...(draft.exit === 'apply'
            ? { exit: 'apply', invoiceId: draft.invoice_id ?? '' }
            : { exit: 'return_owed' }),
        },
        approver,
        invoice && {
          id: invoice.invoice_id,
          tenantId: draft.tenant_id,
          currency,
          outstandingMinor: invoice.outstanding_minor,
          open: true,
        },
      );
      await this.exits.approve(exitId, approver);
      return draft.tenant_id;
    });
    try {
      await this.subscriptionCache.invalidateTenantCache(tenantId);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown';
      this.logger.error(`held exit ${exitId} kept a stale cache: ${reason}`);
    }
    return { exit_id: exitId };
  }

  async recordReturn(operatorId: string, exitId: string, ref: string) {
    await mappingRefusals(() =>
      this.exits.recordReturn(exitId, ref, operatorId.toLowerCase()),
    );
    return { exit_id: exitId };
  }
}
