import { backendApi } from '../backend-api-client';
import {
  assertWithinMaterializationLimit,
  unwrapPage,
  type PageMeta,
} from '../pagination';
import { mapInvoiceRows, type MappedInvoiceWireRow, type RawInvoiceWireRow } from './invoice-row-mapper';
import {
  hasValidInteractivePageMeta,
  interactivePageProgresses,
} from './interactive-page-validation';
import { exactMoneyMinorUnits } from '@/lib/exact-money';
import { normalizeCurrencyCode } from '@/lib/fee-currency';
import {
  firstPageMatchesMeta,
  hasUniqueWireIds,
  isWireIsoDateTime,
} from './wire-response-validation';

export interface InvoiceListParams {
  status?: string;
  student_id?: string;
  start_date?: string;
  end_date?: string;
  term_id?: string;
  limit?: number;
  after?: string;
}

const COMPLETE_LIST_PAGE_SIZE = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FIXED_2_MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;
const INVOICE_STATUSES = new Set([
  'draft',
  'pending',
  'partial',
  'paid',
  'overdue',
  'cancelled',
  'refunded',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isDateString(value: unknown): value is string {
  return isWireIsoDateTime(value);
}

function isExactMoneyString(value: unknown): value is string {
  return typeof value === 'string' && FIXED_2_MONEY.test(value);
}

function isNullableExactMoney(value: unknown): boolean {
  return value === null || isExactMoneyString(value);
}

function exactMinor(value: unknown): bigint | null {
  return isExactMoneyString(value) ? exactMoneyMinorUnits(value) : null;
}

function isValidInvoiceItem(
  value: unknown,
  tenantId: string,
  invoiceId: string,
): boolean {
  if (!isRecord(value)) return false;
  return (
    isUuid(value.id) &&
    value.tenant_id === tenantId &&
    value.invoice_id === invoiceId &&
    (value.fee_structure_id === null || isUuid(value.fee_structure_id)) &&
    isNonEmptyString(value.description) &&
    typeof value.quantity === 'number' &&
    Number.isSafeInteger(value.quantity) &&
    value.quantity > 0 &&
    isExactMoneyString(value.unit_price) &&
    isNullableExactMoney(value.amount) &&
    isDateString(value.created_at) &&
    (value.updated_at === null || isDateString(value.updated_at))
  );
}

function hasCoherentInvoiceMoney(value: Record<string, unknown>): boolean {
  const subtotal = exactMinor(value.subtotal);
  const discount = value.discount_amount === null ? 0n : exactMinor(value.discount_amount);
  const total = exactMinor(value.total_amount);
  const paid = value.amount_paid === null ? 0n : exactMinor(value.amount_paid);
  const balance = value.balance === null ? null : exactMinor(value.balance);
  if (
    subtotal === null ||
    discount === null ||
    total === null ||
    paid === null ||
    discount > subtotal ||
    total !== subtotal - discount ||
    paid > total ||
    (value.balance !== null && (balance === null || balance !== total - paid))
  ) {
    return false;
  }

  const items = value.invoiceItems as Record<string, unknown>[];
  if (items.length === 0) return true;
  let itemTotal = 0n;
  for (const item of items) {
    const unitPrice = exactMinor(item.unit_price);
    const storedAmount = item.amount === null ? null : exactMinor(item.amount);
    const quantity = item.quantity as number;
    if (unitPrice === null || (item.amount !== null && storedAmount === null)) {
      return false;
    }
    const derivedAmount = unitPrice * BigInt(quantity);
    if (storedAmount !== null && storedAmount !== derivedAmount) return false;
    itemTotal += storedAmount ?? derivedAmount;
  }
  return itemTotal === subtotal;
}

function isValidInvoicePageRow(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const student = value.students;
  const term = value.terms;
  const academicYear = value.academic_years;
  return (
    isUuid(value.id) &&
    isUuid(value.tenant_id) &&
    isNonEmptyString(value.invoice_number) &&
    isUuid(value.student_id) &&
    isUuid(value.academic_year_id) &&
    (value.term_id === null || isUuid(value.term_id)) &&
    isDateString(value.issue_date) &&
    isDateString(value.due_date) &&
    isExactMoneyString(value.subtotal) &&
    isNullableExactMoney(value.discount_amount) &&
    isExactMoneyString(value.total_amount) &&
    isNullableExactMoney(value.amount_paid) &&
    isNullableExactMoney(value.balance) &&
    (value.currency === null || normalizeCurrencyCode(value.currency) !== null) &&
    typeof value.status === 'string' &&
    INVOICE_STATUSES.has(value.status) &&
    (value.notes === null || typeof value.notes === 'string') &&
    isUuid(value.created_by) &&
    isDateString(value.created_at) &&
    isDateString(value.updated_at) &&
    (value.organization_id === null || isUuid(value.organization_id)) &&
    (value.issued_date === null || isDateString(value.issued_date)) &&
    (value.deleted_at === null || isDateString(value.deleted_at)) &&
    isRecord(student) &&
    student.id === value.student_id &&
    isNonEmptyString(student.first_name) &&
    isNonEmptyString(student.last_name) &&
    isNonEmptyString(student.admission_number) &&
    ((value.term_id === null && term === null) ||
      (isUuid(value.term_id) &&
        isRecord(term) &&
        term.id === value.term_id &&
        isNonEmptyString(term.name))) &&
    isRecord(academicYear) &&
    academicYear.id === value.academic_year_id &&
    isNonEmptyString(academicYear.name) &&
    Array.isArray(value.invoiceItems) &&
    value.invoiceItems.every((item) =>
      isValidInvoiceItem(item, value.tenant_id as string, value.id as string),
    ) &&
    hasCoherentInvoiceMoney(value)
  );
}

export interface InvoicePage {
  data: MappedInvoiceWireRow[];
  meta: Required<Pick<PageMeta, 'hasMore' | 'nextCursor' | 'total' | 'limit'>> & {
    generation: string;
  };
}

interface RawInvoicePage {
  data: RawInvoiceWireRow[];
  meta: Required<Pick<PageMeta, 'hasMore' | 'nextCursor' | 'total' | 'limit'>> & {
    generation: string;
  };
}

async function fetchValidatedInvoiceWirePage(
  params: InvoiceListParams = {},
): Promise<RawInvoicePage> {
  const page = unwrapPage(
    await backendApi.get<unknown>('/finance/invoices', {
      params: { ...params, limit: params.limit ?? COMPLETE_LIST_PAGE_SIZE },
    }),
  );
  if (
    !Array.isArray(page.data) ||
    !hasValidInteractivePageMeta(page.meta, { requireGeneration: true }) ||
    !interactivePageProgresses(page.data, page.meta as { hasMore: boolean }) ||
    page.data.length > page.meta.limit ||
    page.data.length > page.meta.total ||
    (!params.after && !firstPageMatchesMeta(page.data, page.meta)) ||
    !hasUniqueWireIds(page.data) ||
    !page.data.every(isValidInvoicePageRow)
  ) {
    throw new Error('Invoice list omitted authoritative pagination metadata');
  }
  return {
    data: page.data,
    meta: {
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor,
      total: page.meta.total,
      limit: page.meta.limit,
      generation: page.meta.generation as string,
    },
  };
}

/** One bounded page for interactive invoice-management screens. */
export async function fetchInvoicePage(
  params: InvoiceListParams = {},
): Promise<InvoicePage> {
  const page = await fetchValidatedInvoiceWirePage(params);
  return {
    data: mapInvoiceRows(page.data),
    meta: {
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor ?? null,
      total: page.meta.total,
      limit: page.meta.limit,
      generation: page.meta.generation,
    },
  };
}

/**
 * Load a complete invoice list by default. An explicit limit remains a
 * deliberate one-page request for callers such as compact dashboard widgets.
 */
export async function fetchInvoiceRows(
  params?: InvoiceListParams,
): Promise<RawInvoiceWireRow[]> {
  if (params?.limit !== undefined) {
    return (await fetchValidatedInvoiceWirePage(params)).data;
  }
  if (params?.after) {
    throw new Error('A complete invoice read cannot start from a continuation cursor');
  }
  const rows: RawInvoiceWireRow[] = [];
  const seen = new Set<string>();
  let after: string | undefined;
  let expectedTotal: number | undefined;
  let expectedGeneration: string | undefined;
  while (true) {
    const page = await fetchValidatedInvoiceWirePage({
      ...params,
      limit: COMPLETE_LIST_PAGE_SIZE,
      after,
    });
    expectedTotal ??= page.meta.total;
    expectedGeneration ??= page.meta.generation;
    if (
      page.meta.total !== expectedTotal ||
      page.meta.generation !== expectedGeneration
    ) {
      throw new Error('Invoice pagination snapshot changed between pages');
    }
    assertWithinMaterializationLimit(rows.length + page.data.length, {
      resource: 'Invoices',
      maxRows: 10_000,
    });
    rows.push(...page.data);
    if (new Set(rows.map((row) => row.id)).size !== rows.length) {
      throw new Error('Invoice pagination repeated a row identity');
    }
    if (!page.meta.hasMore) {
      if (rows.length !== expectedTotal) {
        throw new Error('Invoice pagination ended before the authoritative total');
      }
      return rows;
    }
    const next = page.meta.nextCursor;
    if (!next || next === after || seen.has(next)) {
      throw new Error('Invoice pagination did not advance its cursor');
    }
    seen.add(next);
    after = next;
  }
}
