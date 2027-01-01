// J175: link a collected payment to the alumnus who made it. Backend:
// backend/src/alumni/alumni-contribution-finance-link.controller.ts. Every
// reference comes from the list; nothing is typed.

import { backendApi } from './backendApi';

const BASE = '/alumni/contributions/finance-links';

export interface LinkablePayment {
  finance_settlement_id: string;
  alumni_id: string;
  alumni_name: string | null;
  relationship_version_id: string;
  receipt_number: string;
  payment_date: string;
  /** Exact decimal text from the ledger. */
  amount: string;
  currency: string;
}

export async function listLinkablePayments(organizationId: string, after?: string) {
  const { data } = await backendApi.get<{ data: LinkablePayment[]; next_cursor: string | null }>(
    `${BASE}/payments`,
    { params: { organization_id: organizationId, limit: 25, ...(after && { after }) } },
  );
  return data;
}

const content = (payment: LinkablePayment) =>
  [payment.finance_settlement_id, payment.alumni_id, payment.relationship_version_id].join(':');

/**
 * One intent id for one payment content, kept through step-up, a lost answer
 * and a refusal, until the server says it was linked (INV-VERIFY-191).
 */
export function linkIntents() {
  const kept = new Map<string, string>();
  return {
    intentFor(payment: LinkablePayment): string {
      const id = kept.get(content(payment)) ?? crypto.randomUUID();
      kept.set(content(payment), id);
      return id;
    },
    linked(payment: LinkablePayment): void {
      kept.delete(content(payment));
    },
  };
}

export async function linkPayment(payment: LinkablePayment, intentId: string): Promise<void> {
  await backendApi.post(
    BASE,
    {
      intent_id: intentId,
      alumni_id: payment.alumni_id,
      relationship_version_id: payment.relationship_version_id,
      finance_settlement_id: payment.finance_settlement_id,
    },
    { headers: { 'Idempotency-Key': intentId } },
  );
}
