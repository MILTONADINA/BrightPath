import { EXACT_MONEY_PATTERN } from "@/lib/exact-money";
import {
  hasValidInteractivePageMeta,
  interactivePageProgresses,
} from "./interactive-page-validation";
import type { Payment } from "./types";
import {
  firstPageMatchesMeta,
  hasUniqueWireIds,
  isWireCurrency,
  isWireIsoDateTime,
  isWireRecord,
  isWireString,
  isWireUuid,
  pageLengthFitsMeta,
} from "./wire-response-validation";
import {
  isPaymentWireMethod,
  isPaymentWireStatus,
} from "./payment-wire-vocabulary";

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isNullableUuid(value: unknown): value is string | null {
  return value === null || isWireUuid(value);
}

function isNullableDateTime(value: unknown): value is string | null {
  return value === null || isWireIsoDateTime(value);
}

function hasValidStudent(value: unknown, studentId: unknown): boolean {
  return (
    isWireRecord(value) &&
    isWireUuid(value.id) &&
    value.id === studentId &&
    isWireString(value.first_name) &&
    isWireString(value.last_name) &&
    isWireString(value.admission_number)
  );
}

function hasValidInvoice(value: unknown, invoiceId: unknown): boolean {
  return invoiceId === null
    ? value === null
    : isWireUuid(invoiceId) &&
        isWireRecord(value) &&
        isWireUuid(value.id) &&
        value.id === invoiceId &&
        isWireString(value.invoice_number);
}

function hasValidPayment(value: unknown): value is Payment {
  return (
    isWireRecord(value) &&
    isWireUuid(value.id) &&
    isWireUuid(value.tenant_id) &&
    isWireString(value.receipt_number, { maxLength: 100 }) &&
    isWireUuid(value.student_id) &&
    isNullableUuid(value.invoice_id) &&
    isNullableUuid(value.guardian_id) &&
    typeof value.amount === "string" &&
    EXACT_MONEY_PATTERN.test(value.amount) &&
    (value.currency === null || isWireCurrency(value.currency)) &&
    isPaymentWireMethod(value.payment_method) &&
    isNullableString(value.payment_reference) &&
    isNullableString(value.phone_number) &&
    isWireIsoDateTime(value.payment_date) &&
    isNullableUuid(value.processed_by) &&
    isPaymentWireStatus(value.status) &&
    isNullableString(value.notes) &&
    (value.metadata === null || isWireRecord(value.metadata)) &&
    isWireIsoDateTime(value.created_at) &&
    isWireIsoDateTime(value.updated_at) &&
    isNullableUuid(value.organization_id) &&
    isNullableDateTime(value.deleted_at) &&
    hasValidStudent(value.students, value.student_id) &&
    hasValidInvoice(value.invoices, value.invoice_id)
  );
}

export function assertPaymentPage(
  page: { data: unknown; meta?: unknown },
  options: { firstPage?: boolean } = {},
): asserts page is {
  data: Payment[];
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
    !page.data.every(hasValidPayment)
  ) {
    throw new Error("Payment list omitted authoritative pagination metadata");
  }
}
