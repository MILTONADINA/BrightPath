import type { PaymentPlan } from "./types";
import { exactMoneyMinorUnits } from "@/lib/exact-money";
import {
  isWireCalendarDate,
  isWireCurrency,
  isWireIsoDateTime,
  isWireNonNegativeInteger,
  isWireRecord,
  isWireUuid,
} from "./wire-response-validation";

const EXACT_FIXED_MONEY = /^(?:0|[1-9]\d*)\.\d{2}$/;
const PLAN_FREQUENCIES = new Set(["monthly", "weekly", "termly"]);
const PLAN_STATUSES = new Set(["active", "completed", "cancelled"]);
const INSTALLMENT_STATUSES = new Set(["pending", "paid", "overdue"]);

function hasValidSchedule(
  value: unknown,
  installments: number,
  expectedTotal: string,
): value is PaymentPlan["payment_schedule"] {
  if (!Array.isArray(value) || value.length !== installments) return false;
  let total = 0n;
  const ids = new Set<string>();
  for (const [index, item] of value.entries()) {
    if (
      !isWireRecord(item) ||
      !isWireUuid(item.id) ||
      ids.has(item.id) ||
      item.installment_number !== index + 1 ||
      !isWireCalendarDate(item.due_date) ||
      typeof item.amount !== "string" ||
      !EXACT_FIXED_MONEY.test(item.amount) ||
      typeof item.status !== "string" ||
      !INSTALLMENT_STATUSES.has(item.status)
    ) {
      return false;
    }
    ids.add(item.id);
    total += exactMoneyMinorUnits(item.amount)!;
  }
  return total === exactMoneyMinorUnits(expectedTotal);
}

function decodePaymentPlanSummary(
  value: unknown,
  expectedStudentId?: string,
): PaymentPlan {
  if (
    !isWireRecord(value) ||
    !isWireUuid(value.id) ||
    !isWireUuid(value.tenant_id) ||
    !isWireUuid(value.student_id) ||
    (expectedStudentId !== undefined && value.student_id !== expectedStudentId) ||
    typeof value.total_amount !== "string" ||
    !EXACT_FIXED_MONEY.test(value.total_amount) ||
    !isWireCurrency(value.currency) ||
    !isWireNonNegativeInteger(value.installments) ||
    value.installments < 1 ||
    value.installments > 60 ||
    typeof value.frequency !== "string" ||
    !PLAN_FREQUENCIES.has(value.frequency) ||
    typeof value.status !== "string" ||
    !PLAN_STATUSES.has(value.status) ||
    !hasValidSchedule(value.payment_schedule, value.installments, value.total_amount) ||
    !isWireIsoDateTime(value.created_at)
  ) {
    throw new Error("Invalid payment-plan summary response");
  }

  // Materialize only the exact, validated summary contract.
  return {
    id: value.id,
    tenant_id: value.tenant_id,
    student_id: value.student_id,
    total_amount: value.total_amount,
    currency: value.currency,
    installments: value.installments,
    frequency: value.frequency as PaymentPlan["frequency"],
    status: value.status as PaymentPlan["status"],
    payment_schedule: value.payment_schedule,
    created_at: value.created_at,
  };
}

export function decodePaymentPlanSummaries(
  value: unknown,
  expectedStudentId?: string,
): PaymentPlan[] {
  if (!Array.isArray(value)) {
    throw new Error("Invalid payment-plan summary response");
  }
  const ids = new Set<string>();
  return value.map((row) => {
    const plan = decodePaymentPlanSummary(row, expectedStudentId);
    if (ids.has(plan.id)) {
      throw new Error("Invalid payment-plan summary response");
    }
    ids.add(plan.id);
    return plan;
  });
}
