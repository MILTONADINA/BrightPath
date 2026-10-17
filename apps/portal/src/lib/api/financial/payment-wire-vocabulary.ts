export const PAYMENT_WIRE_METHODS = [
  "mpesa",
  "bank_transfer",
  "cash",
  "cheque",
  "card",
  "airtel_money",
  "mtn_momo",
  "mtn_mobile_money",
  "mobile_money",
  "orange_money",
  "tigopesa",
  "stripe",
  "online",
  "manual_installment",
  "airtel",
  "mtn",
] as const;

export type PaymentWireMethod = (typeof PAYMENT_WIRE_METHODS)[number];

export const PAYMENT_WIRE_STATUSES = [
  "pending",
  "completed",
  "failed",
  "cancelled",
  "refunded",
  "verified",
  "disputed",
  "rejected",
  "flagged",
] as const;

export type PaymentWireStatus = (typeof PAYMENT_WIRE_STATUSES)[number];

const METHOD_SET = new Set<string>(PAYMENT_WIRE_METHODS);
const STATUS_SET = new Set<string>(PAYMENT_WIRE_STATUSES);

export function isPaymentWireMethod(value: unknown): value is PaymentWireMethod {
  return typeof value === "string" && METHOD_SET.has(value);
}

export function isPaymentWireStatus(value: unknown): value is PaymentWireStatus {
  return typeof value === "string" && STATUS_SET.has(value);
}
