import { EXACT_MONEY_PATTERN, exactMoneyMinorUnits } from "@/lib/exact-money";
import type { PaymentPlanWithDetails } from "./types";
import { interactivePageProgresses } from "./interactive-page-validation";
import {
  isWireCalendarDate,
  isWireCurrency,
  isWireNonNegativeInteger,
  isWireRecord,
  isWireString,
  isWireUuid,
  firstPageMatchesMeta,
  hasUniqueWireIds,
  pageLengthFitsMeta,
} from "./wire-response-validation";

export interface PaymentPlansDetailedPage {
  data: PaymentPlanWithDetails[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
    generation: string;
    statusCounts: Record<string, number>;
  };
}

function hasValidStudent(value: unknown): boolean {
  return (
    isWireRecord(value) &&
    isWireString(value.first_name) &&
    isWireString(value.last_name) &&
    isWireString(value.admission_number)
  );
}

const PLAN_STATUSES = new Set(["active", "completed", "cancelled"]);
const INSTALLMENT_STATUSES = new Set(["pending", "paid", "overdue"]);

function hasValidInstallment(value: unknown, expectedCurrency: string): boolean {
  if (!isWireRecord(value) || !INSTALLMENT_STATUSES.has(String(value.status))) {
    return false;
  }
  const paidDateValid =
    value.status === "paid"
      ? isWireCalendarDate(value.paid_date)
      : value.paid_date === null;
  return (
    isWireUuid(value.id) &&
    value.currency === expectedCurrency &&
    typeof value.amount === "string" &&
    EXACT_MONEY_PATTERN.test(value.amount) &&
    isWireCalendarDate(value.due_date) &&
    paidDateValid
  );
}

function hasValidPlan(value: unknown): boolean {
  if (!isWireRecord(value) || !Array.isArray(value.installments)) return false;
  const total = exactMoneyMinorUnits(value.total_amount);
  const installmentIds = new Set<string>();
  let installmentTotal = 0n;
  for (const installment of value.installments) {
    if (!hasValidInstallment(installment, String(value.currency))) return false;
    if (installmentIds.has(installment.id)) return false;
    installmentIds.add(installment.id);
    installmentTotal += exactMoneyMinorUnits(installment.amount)!;
  }
  return (
    isWireUuid(value.id) &&
    typeof value.total_amount === "string" &&
    EXACT_MONEY_PATTERN.test(value.total_amount) &&
    total !== null &&
    installmentTotal === total &&
    isWireCurrency(value.currency) &&
    PLAN_STATUSES.has(String(value.status)) &&
    hasValidStudent(value.student) &&
    value.installments.length > 0
  );
}

function hasValidStatusCounts(value: unknown): value is Record<string, number> {
  return (
    isWireRecord(value) &&
    Object.entries(value).every(
      ([status, count]) => PLAN_STATUSES.has(status) && isWireNonNegativeInteger(count),
    )
  );
}

export function assertPaymentPlansDetailedPage(
  value: unknown,
  options: { firstPage?: boolean } = {},
): asserts value is PaymentPlansDetailedPage {
  if (!isWireRecord(value) || !Array.isArray(value.data) || !isWireRecord(value.meta)) {
    throw new Error("Invalid detailed payment-plan page response");
  }
  const { meta } = value;
  const cursorIsValid =
    meta.nextCursor === null ||
    (typeof meta.nextCursor === "string" &&
      meta.nextCursor.length > 0 &&
      meta.nextCursor.length <= 2048);
  const hasCursor = typeof meta.nextCursor === "string";
  const generationIsValid =
    typeof meta.generation === "string" && /^[a-f0-9]{32}$/.test(meta.generation);
  if (
    !isWireNonNegativeInteger(meta.total) ||
    !isWireNonNegativeInteger(meta.limit) ||
    meta.limit < 1 ||
    meta.limit > 100 ||
    typeof meta.hasMore !== "boolean" ||
    !cursorIsValid ||
    meta.hasMore !== hasCursor ||
    !generationIsValid ||
    !hasValidStatusCounts(meta.statusCounts) ||
    Object.values(meta.statusCounts).reduce((sum, count) => sum + count, 0) !== meta.total ||
    !interactivePageProgresses(value.data, meta as { hasMore: boolean }) ||
    !pageLengthFitsMeta(value.data, meta as { limit: number; total: number }) ||
    (options.firstPage === true &&
      !firstPageMatchesMeta(
        value.data,
        meta as { hasMore: boolean; limit: number; total: number },
      )) ||
    !hasUniqueWireIds(value.data) ||
    !value.data.every(hasValidPlan)
  ) {
    throw new Error("Invalid detailed payment-plan page response");
  }
}
