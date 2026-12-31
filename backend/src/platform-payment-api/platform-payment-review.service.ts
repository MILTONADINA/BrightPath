import { Injectable } from '@nestjs/common';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import type { PlatformPaymentReviewPageDto } from './dto/platform-payment.dto';
import { PlatformPaymentComposition } from './platform-payment-composition';
import { mappingRefusals } from './platform-payment-refusal.helper';
import { operatorActionRequired } from './platform-payment-view.helper';

const DEFAULT_LIMIT = 25;

/** Read only: exits are the exit service's writes. */
@Injectable()
export class PlatformPaymentReviewService {
  constructor(private readonly composition: PlatformPaymentComposition) {}

  async list(
    operatorId: string,
    query: { limit?: number; cursor?: string },
  ): Promise<PlatformPaymentReviewPageDto> {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const binding: ListCursorBinding & { keyKind: 'id' } = {
      endpoint: 'GET /platform/payments/review',
      keyKind: 'id',
      filter: { operator: operatorId },
      tenantId: 'control-plane',
      schoolIds: null,
    };
    const after = decodeListCursorId(query.cursor, binding);
    const { reads } = this.composition.stores;
    const found = await reads.attention(after, limit + 1);
    const page = found.slice(0, limit);
    const journals = await reads.journals(page);
    const held = await this.composition.stores.exits.facts(page);
    const now = this.composition.bound.runtime.now();
    const items = await mappingRefusals(() =>
      Promise.resolve(
        page.map((key) => {
          const row = this.composition.ledger.project(
            key,
            journals.get(key.paymentId) ?? [],
          );
          return {
            payment_id: key.paymentId,
            tenant_id: key.tenantId,
            school_id: key.schoolId,
            provider: row.provider === 'mpesa' ? 'mpesa' : 'stripe',
            currency: row.expected.currency,
            amount_minor: row.expected.amountMinor,
            status: row.status,
            reconciliation_required: row.reconciliationRequired === true,
            reference_unconfirmed: row.referenceUnconfirmed === true,
            operator_action_required: operatorActionRequired(row, now),
            released_reason: row.released ?? null,
            claimed_at: row.claimedAt ?? null,
            dispatched_at: row.dispatchedAt ?? null,
            held: held.get(key.paymentId) ?? {
              offer: null,
              exit: null,
              invoices: [],
            },
          } as const;
        }),
      ),
    );
    return {
      items,
      pagination: 'LIVE_KEYSET',
      next_cursor:
        found.length > limit
          ? encodeListCursor(page[page.length - 1].paymentId, binding)
          : null,
    };
  }
}
