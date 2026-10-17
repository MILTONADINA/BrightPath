import { backendApi } from '../backend-api-client';
import {
  assertWithinMaterializationLimit,
  unwrapPage,
} from '../pagination';

export interface PaymentTransaction {
  id: string;
  gateway_id?: string;
  tenant_id: string;
  amount: string;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'cancelled' | 'refunded' | string;
  payment_method?: string;
  external_id?: string;
  created_at: string;
}

export interface PaymentTransactionFilters {
  status?: string;
  invoice_id?: string;
}

type Aggregate = { currency: string; amount: string; count: number };
type Page = {
  data: PaymentTransaction[];
  meta: {
    total: number;
    hasMore: boolean;
    nextCursor: string | null;
    generation: string;
  };
  aggregates: Aggregate[];
  settledAggregates: Aggregate[];
};

function validPage(value: unknown): value is Page {
  if (!value || typeof value !== 'object') return false;
  const page = value as Partial<Page>;
  return Array.isArray(page.data) &&
    Array.isArray(page.aggregates) &&
    Array.isArray(page.settledAggregates) &&
    !!page.meta &&
    Number.isInteger(page.meta.total) &&
    page.meta.total >= 0 &&
    typeof page.meta.hasMore === 'boolean' &&
    (page.meta.nextCursor === null || typeof page.meta.nextCursor === 'string') &&
    typeof page.meta.generation === 'string' &&
    /^[a-f0-9]{32}$/.test(page.meta.generation);
}

async function fetchPage(
  filters: PaymentTransactionFilters | undefined,
  after?: string,
): Promise<Page> {
  const { data } = await backendApi.get<unknown>('/finance/payment-transactions', {
    params: { ...filters, limit: 100, after },
  });
  const page = unwrapPage({ data });
  const body = data && typeof data === 'object' && !Array.isArray(data)
    ? data as Record<string, unknown>
    : {};
  const normalized = {
    data: page.data,
    meta: page.meta,
    aggregates: body.aggregates,
    settledAggregates: body.settledAggregates,
  };
  if (!validPage(normalized) || normalized.data.length > normalized.meta.total) {
    throw new Error('Gateway transaction feed omitted authoritative pagination metadata');
  }
  return normalized;
}

/** Materialize one generation-bound gateway feed, preserving first-page summaries. */
export async function fetchAllPaymentTransactionRows(
  filters?: PaymentTransactionFilters,
): Promise<{
  transactions: PaymentTransaction[];
  aggregates: Aggregate[];
  settledAggregates: Aggregate[];
  total: number;
}> {
  const rows: PaymentTransaction[] = [];
  const seen = new Set<string>();
  let after: string | undefined;
  let expectedTotal: number | undefined;
  let expectedGeneration: string | undefined;
  let aggregates: Aggregate[] = [];
  let settledAggregates: Aggregate[] = [];
  while (true) {
    const page = await fetchPage(filters, after);
    expectedTotal ??= page.meta.total;
    expectedGeneration ??= page.meta.generation;
    if (page.meta.total !== expectedTotal || page.meta.generation !== expectedGeneration) {
      throw new Error('Gateway transaction pagination snapshot changed between pages');
    }
    if (rows.length === 0) {
      aggregates = page.aggregates;
      settledAggregates = page.settledAggregates;
    }
    assertWithinMaterializationLimit(rows.length + page.data.length, {
      resource: 'Gateway transaction feed',
      maxRows: 10_000,
    });
    for (const row of page.data) {
      if (seen.has(row.id)) throw new Error('Gateway transaction pagination repeated a row identity');
      seen.add(row.id);
      rows.push(row);
    }
    if (!page.meta.hasMore) {
      if (rows.length !== expectedTotal) {
        throw new Error('Gateway transaction pagination ended before the authoritative total');
      }
      return { transactions: rows, aggregates, settledAggregates, total: expectedTotal };
    }
    const next = page.meta.nextCursor;
    if (!next || next === after) throw new Error('Gateway transaction pagination did not advance its cursor');
    after = next;
  }
}
