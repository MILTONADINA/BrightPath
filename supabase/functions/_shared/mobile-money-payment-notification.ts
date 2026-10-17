import type { DecimalMoneyString } from "./exact-money.ts";

export type MobileMoneyNotificationProvider = "airtel" | "mtn";

export interface MobileMoneyNotificationPayment {
  id: string;
  amount: DecimalMoneyString;
  currency?: string | null;
  student_id: string;
  guardian_id?: string | null;
  processed_by?: string | null;
  tenant_id: string;
}

export interface MobileMoneyNotificationRow {
  id: string;
  recipient_id: string;
  tenant_id: string;
  subject: string;
  body: string;
  type: string;
  channel: string;
  status: string;
  metadata: Record<string, unknown>;
}

export type MobileMoneyNotificationResult =
  | { state: "persisted" | "already-persisted"; error: null }
  | { state: "retryable-error" | "terminal-error"; error: unknown };

interface SupabaseError {
  code?: unknown;
  message?: unknown;
  status?: unknown;
}

interface PaymentNotificationClient {
  from(table: string): any;
}

interface GuardianRecipientResult {
  recipientId?: string;
  failure?: MobileMoneyNotificationResult;
}

const encoder = new TextEncoder();

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const code = (error as SupabaseError).code;
  return typeof code === "string" ? code : undefined;
}

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const status = (error as SupabaseError).status;
  return typeof status === "number" ? status : undefined;
}

/**
 * Database/network errors are retryable; malformed rows and schema/FK drift are
 * terminal for this exact callback. The latter receive a non-2xx 422 without
 * provoking an endless provider retry storm.
 */
export function classifyNotificationError(
  error: unknown,
): "retryable-error" | "terminal-error" {
  const code = errorCode(error);
  const status = errorStatus(error);
  if (
    status === 408 || status === 429 || (status !== undefined && status >= 500)
  ) {
    return "retryable-error";
  }
  if (!code) return "retryable-error";

  if (
    code.startsWith("08") ||
    code.startsWith("40") ||
    code.startsWith("53") ||
    code === "55P03" ||
    code.startsWith("57") ||
    code.startsWith("58") ||
    ["PGRST000", "PGRST001", "PGRST002", "PGRST003"].includes(code)
  ) {
    return "retryable-error";
  }

  if (
    code.startsWith("22") ||
    code.startsWith("23") ||
    code.startsWith("42") ||
    code.startsWith("PGRST") ||
    code === "RECIPIENT_NOT_FOUND" ||
    code === "PAYMENT_AMOUNT_INVALID" ||
    code === "PAYMENT_CURRENCY_INVALID" ||
    code === "NOTIFICATION_CONFLICT"
  ) {
    return "terminal-error";
  }

  return "retryable-error";
}

function failure(error: unknown): MobileMoneyNotificationResult {
  return { state: classifyNotificationError(error), error };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as SupabaseError).message);
  }
  return String(error);
}

/** Stable UUID makes notification insertion idempotent across webhook retries. */
export async function paymentNotificationId(
  provider: MobileMoneyNotificationProvider,
  paymentId: string,
): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      encoder.encode(`brightpath:momo-notification:${provider}:${paymentId}`),
    ),
  ).slice(0, 16);
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = [...digest].map((value) => value.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${
    hex.slice(16, 20)
  }-${hex.slice(20)}`;
}

function linkedGuardianUserId(row: unknown): string | undefined {
  if (!row || typeof row !== "object") return undefined;
  const guardians = (row as { guardians?: unknown }).guardians;
  const guardian = Array.isArray(guardians) ? guardians[0] : guardians;
  if (!guardian || typeof guardian !== "object") return undefined;
  const userId = (guardian as { user_id?: unknown }).user_id;
  return typeof userId === "string" && userId.length > 0 ? userId : undefined;
}

async function resolveGuardianRecipient(
  client: PaymentNotificationClient,
  payment: MobileMoneyNotificationPayment,
): Promise<GuardianRecipientResult> {
  try {
    if (typeof payment.processed_by === "string" && payment.processed_by) {
      return { recipientId: payment.processed_by };
    }
    const { data: student, error: studentError } = await client
      .from("students")
      .select("profile_id")
      .eq("id", payment.student_id)
      .eq("tenant_id", payment.tenant_id)
      .maybeSingle();
    if (studentError) return { failure: failure(studentError) };
    if (typeof student?.profile_id === "string" && student.profile_id) {
      return { recipientId: student.profile_id };
    }
    if (payment.guardian_id) {
      const { data: guardian, error } = await client
        .from("guardians")
        .select("user_id")
        .eq("id", payment.guardian_id)
        .eq("tenant_id", payment.tenant_id)
        .maybeSingle();
      if (error) return { failure: failure(error) };
      if (
        typeof guardian?.user_id === "string" && guardian.user_id.length > 0
      ) {
        return { recipientId: guardian.user_id };
      }
    } else {
      const { data: link, error } = await client
        .from("student_guardians")
        .select(
          "guardian_id, is_primary_contact, guardians!inner(user_id, tenant_id)",
        )
        .eq("student_id", payment.student_id)
        .eq("tenant_id", payment.tenant_id)
        .eq("guardians.tenant_id", payment.tenant_id)
        .not("guardians.user_id", "is", null)
        .order("is_primary_contact", { ascending: false })
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) return { failure: failure(error) };
      const recipientId = linkedGuardianUserId(link);
      if (recipientId) return { recipientId };
    }
  } catch (error) {
    return { failure: failure(error) };
  }

  return {
    failure: failure({
      code: "RECIPIENT_NOT_FOUND",
      message:
        `Payment ${payment.id} has no payer or guardian linked to a public.users account`,
    }),
  };
}

function sameNotification(
  stored: Record<string, unknown>,
  expected: MobileMoneyNotificationRow,
): boolean {
  const metadata = stored.metadata;
  return stored.id === expected.id &&
    stored.recipient_id === expected.recipient_id &&
    stored.tenant_id === expected.tenant_id &&
    stored.subject === expected.subject &&
    stored.body === expected.body &&
    stored.type === expected.type &&
    stored.channel === expected.channel &&
    metadata !== null && typeof metadata === "object" &&
    (metadata as Record<string, unknown>).payment_id ===
      expected.metadata.payment_id &&
    (metadata as Record<string, unknown>).provider ===
      expected.metadata.provider &&
    (metadata as Record<string, unknown>).currency ===
      expected.metadata.currency;
}

export function canonicalReceiptAmount(value: unknown): string | null {
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return null;
  return `${match[1]}.${(match[2] ?? "").padEnd(2, "0")}`;
}

function receiptCurrency(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const currency = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(currency) ? currency : null;
}

async function confirmDuplicate(
  client: PaymentNotificationClient,
  row: MobileMoneyNotificationRow,
): Promise<MobileMoneyNotificationResult> {
  try {
    const { data, error } = await client
      .from("notifications")
      .select(
        "id, recipient_id, tenant_id, subject, body, type, channel, metadata",
      )
      .eq("id", row.id)
      .eq("tenant_id", row.tenant_id)
      .maybeSingle();
    if (error) return failure(error);
    if (data && sameNotification(data, row)) {
      return { state: "already-persisted", error: null };
    }
    return failure({
      code: "NOTIFICATION_CONFLICT",
      message: `Notification ${row.id} conflicts with the expected payment row`,
    });
  } catch (error) {
    return failure(error);
  }
}

/**
 * Resolve the parent-facing recipient, insert the canonical row, and inspect
 * every Supabase `{ error }`. Duplicate callbacks converge on one deterministic
 * primary key and validate the row before being acknowledged.
 */
export async function persistMobileMoneyPaymentNotification(
  client: PaymentNotificationClient,
  provider: MobileMoneyNotificationProvider,
  payment: MobileMoneyNotificationPayment,
  buildRow: (
    recipientId: string,
    tenantId: string,
    amount: string,
    currency: string,
    paymentId: string,
  ) => Omit<MobileMoneyNotificationRow, "id" | "status">,
): Promise<MobileMoneyNotificationResult> {
  const amount = canonicalReceiptAmount(payment.amount);
  if (!amount) {
    return failure({
      code: "PAYMENT_AMOUNT_INVALID",
      message: `Payment ${payment.id} has no exact receipt amount`,
    });
  }
  const currency = receiptCurrency(payment.currency);
  if (!currency) {
    return failure({
      code: "PAYMENT_CURRENCY_INVALID",
      message: `Payment ${payment.id} has no unambiguous ISO currency`,
    });
  }
  const recipient = await resolveGuardianRecipient(client, payment);
  if (recipient.failure) return recipient.failure;

  const row: MobileMoneyNotificationRow = {
    id: await paymentNotificationId(provider, payment.id),
    ...buildRow(
      recipient.recipientId!,
      payment.tenant_id,
      amount,
      currency,
      payment.id,
    ),
    status: "pending",
  };

  try {
    const { data, error } = await client
      .from("notifications")
      .insert(row)
      .select("id")
      .maybeSingle();
    if (errorCode(error) === "23505") return confirmDuplicate(client, row);
    if (error) return failure(error);
    if (!data || data.id !== row.id) {
      return failure(
        new Error(`Notification ${row.id} insert returned no persisted row`),
      );
    }
    return { state: "persisted", error: null };
  } catch (error) {
    return failure(
      new Error(`Notification ${row.id} insert failed: ${errorMessage(error)}`),
    );
  }
}

export function notificationFailureStatus(
  result: MobileMoneyNotificationResult,
): 422 | 503 | null {
  if (result.state === "terminal-error") return 422;
  if (result.state === "retryable-error") return 503;
  return null;
}
