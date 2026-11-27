import { compareExactMoney, EXACT_MONEY_PATTERN } from "@/lib/exact-money";
import {
  hasValidInteractivePageMeta,
  interactivePageProgresses,
} from "./interactive-page-validation";
import {
  isWireCurrency,
  isWireIsoDateTime,
  isWireRecord,
  isWireString,
  isWireUuid,
  firstPageMatchesMeta,
  hasUniqueWireIds,
  pageLengthFitsMeta,
} from "./wire-response-validation";
import {
  isPaymentWireMethod,
  isPaymentWireStatus,
} from "./payment-wire-vocabulary";

const REFUND_STATUSES = new Set(["pending", "approved", "processed", "rejected"]);

export interface RefundPageWireItem {
  id: string;
  tenant_id: string;
  payment_id: string;
  student_id: string;
  amount: string;
  currency: string;
  reason: string | null;
  refund_method: string | null;
  status: string;
  requested_by: string | null;
  approved_by: string | null;
  processed_date: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  payments: {
    id: string;
    receipt_number: string;
    amount: string;
    payment_method: string;
    payment_date: string;
    status: string;
  };
  students: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
  };
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isNullableUuid(value: unknown): value is string | null {
  return value === null || isWireUuid(value);
}

function isNullableDateTime(value: unknown): value is string | null {
  return value === null || isWireIsoDateTime(value);
}

function isPayment(value: unknown): boolean {
  return (
    isWireRecord(value) &&
    isWireUuid(value.id) &&
    isWireString(value.receipt_number) &&
    typeof value.amount === "string" && EXACT_MONEY_PATTERN.test(value.amount) &&
    isPaymentWireMethod(value.payment_method) &&
    isWireIsoDateTime(value.payment_date) &&
    isPaymentWireStatus(value.status)
  );
}

function isStudent(value: unknown): boolean {
  return (
    isWireRecord(value) &&
    isWireUuid(value.id) &&
    isWireString(value.first_name) &&
    isWireString(value.last_name) &&
    isWireString(value.admission_number)
  );
}

function isRefund(value: unknown): value is RefundPageWireItem {
  return (
    isWireRecord(value) &&
    isWireUuid(value.id) &&
    isWireUuid(value.tenant_id) &&
    isWireUuid(value.payment_id) &&
    isWireUuid(value.student_id) &&
    typeof value.amount === "string" && EXACT_MONEY_PATTERN.test(value.amount) &&
    isWireCurrency(value.currency) &&
    isNullableString(value.reason) &&
    isNullableString(value.refund_method) &&
    typeof value.status === "string" &&
    REFUND_STATUSES.has(value.status) &&
    isNullableUuid(value.requested_by) &&
    isNullableUuid(value.approved_by) &&
    isNullableDateTime(value.processed_date) &&
    isWireIsoDateTime(value.created_at) &&
    isWireIsoDateTime(value.updated_at) &&
    isNullableDateTime(value.deleted_at) &&
    isPayment(value.payments) &&
    isWireRecord(value.payments) &&
    value.payments.id === value.payment_id &&
    compareExactMoney(value.amount, value.payments.amount) !== 1 &&
    isStudent(value.students) &&
    isWireRecord(value.students) &&
    value.students.id === value.student_id
  );
}

export function assertRefundPage(
  page: { data: unknown; meta?: unknown },
  options: { firstPage?: boolean } = {},
): asserts page is {
  data: RefundPageWireItem[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
    generation: string;
  };
} {
  if (
    !Array.isArray(page.data) ||
    !hasValidInteractivePageMeta(page.meta, { requireGeneration: true }) ||
    !interactivePageProgresses(
      page.data,
      page.meta as { hasMore: boolean },
    ) ||
    !pageLengthFitsMeta(page.data, page.meta as { limit: number; total: number }) ||
    (options.firstPage === true &&
      !firstPageMatchesMeta(
        page.data,
        page.meta as { hasMore: boolean; limit: number; total: number },
      )) ||
    !hasUniqueWireIds(page.data) ||
    !page.data.every(isRefund)
  ) {
    throw new Error("Invalid refund page response");
  }
}
