export const PAYMENT_METHODS = [
  { value: "mpesa", label: "M-Pesa" },
  { value: "mtn_momo", label: "MTN MoMo" },
  { value: "airtel_money", label: "Airtel Money" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "card", label: "Card" },
  { value: "cash", label: "Cash" },
  { value: "check", label: "Check" },
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];

export const INVOICE_STATUS = {
  DRAFT: "draft",
  PENDING: "pending",
  PARTIAL: "partial",
  PAID: "paid",
  OVERDUE: "overdue",
  CANCELLED: "cancelled",
} as const;

export type InvoiceStatus =
  (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];

export const INVOICE_STATUSES = [
  {
    value: INVOICE_STATUS.DRAFT,
    label: "Draft",
    color: "text-muted-foreground",
  },
  { value: INVOICE_STATUS.PENDING, label: "Pending", color: "text-warning" },
  {
    value: INVOICE_STATUS.PARTIAL,
    label: "Partially Paid",
    color: "text-info",
  },
  { value: INVOICE_STATUS.PAID, label: "Paid", color: "text-success" },
  {
    value: INVOICE_STATUS.OVERDUE,
    label: "Overdue",
    color: "text-destructive",
  },
  {
    value: INVOICE_STATUS.CANCELLED,
    label: "Cancelled",
    color: "text-muted-foreground",
  },
] as const;

export const PAYMENT_STATUS = {
  PENDING: "pending",
  COMPLETED: "completed",
  FAILED: "failed",
  REFUNDED: "refunded",
  CANCELLED: "cancelled",
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_STATUSES = [
  { value: PAYMENT_STATUS.PENDING, label: "Pending", color: "text-warning" },
  {
    value: PAYMENT_STATUS.COMPLETED,
    label: "Completed",
    color: "text-success",
  },
  { value: PAYMENT_STATUS.FAILED, label: "Failed", color: "text-destructive" },
  {
    value: PAYMENT_STATUS.REFUNDED,
    label: "Refunded",
    color: "text-muted-foreground",
  },
  {
    value: PAYMENT_STATUS.CANCELLED,
    label: "Cancelled",
    color: "text-muted-foreground",
  },
] as const;

export const FEE_TYPES = [
  { value: "tuition", label: "Tuition" },
  { value: "admission", label: "Admission" },
  { value: "transport", label: "Transport" },
  { value: "boarding", label: "Boarding" },
  { value: "lunch", label: "Lunch" },
  { value: "exam", label: "Exam" },
  { value: "activity", label: "Activity" },
  { value: "other", label: "Other" },
] as const;

export type FeeType = (typeof FEE_TYPES)[number]["value"];

export const CURRENCIES = [
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling" },
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "UGX", symbol: "USh", name: "Ugandan Shilling" },
  { code: "TZS", symbol: "TSh", name: "Tanzanian Shilling" },
  { code: "RWF", symbol: "RF", name: "Rwandan Franc" },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];
