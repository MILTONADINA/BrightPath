import { canonicalAuthenticatedProviderAmount } from "../_shared/mobile-money-payment-state.ts";

// M-Pesa callback payload shape, structural validation and metadata
// extraction. Split from index.ts; index.ts re-exports the public names.

export interface MpesaCallbackItem {
  Name: string;
  /**
   * Authoritative money fields carry a non-empty string or finite number. The
   * MpesaReceiptNumber item is reference data only (INV-SEC-036), so its Value
   * may be absent or any JSON value; it is never validated as authority.
   */
  Value?: unknown;
}

export interface MpesaCallback {
  Body: {
    stkCallback: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: {
        Item: MpesaCallbackItem[];
      };
    };
  };
}

// ---------------------------------------------------------------------------
// Payload structural validation
// ---------------------------------------------------------------------------

function exactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean {
  const keys = Object.keys(value);
  return required.every((key) => keys.includes(key)) &&
    keys.every((key) => required.includes(key) || optional.includes(key));
}

const RECEIPT_ITEM_NAME = "MpesaReceiptNumber";

/** Daraja ids are ~30 characters; anything longer is not a Daraja id. */
export const MAX_REFERENCE_LENGTH = 128;

export function isValidMpesaCallback(value: unknown): value is MpesaCallback {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const v = value as Record<string, unknown>;
  if (!exactKeys(v, ["Body"])) return false;

  if (typeof v.Body !== "object" || v.Body === null || Array.isArray(v.Body)) {
    return false;
  }
  const body = v.Body as Record<string, unknown>;
  if (!exactKeys(body, ["stkCallback"])) return false;

  if (
    typeof body.stkCallback !== "object" || body.stkCallback === null ||
    Array.isArray(body.stkCallback)
  ) {
    return false;
  }
  const stk = body.stkCallback as Record<string, unknown>;
  if (
    !exactKeys(stk, [
      "MerchantRequestID",
      "CheckoutRequestID",
      "ResultCode",
      "ResultDesc",
    ], ["CallbackMetadata"])
  ) return false;
  if (stk.CallbackMetadata !== undefined) {
    if (
      !stk.CallbackMetadata || typeof stk.CallbackMetadata !== "object" ||
      Array.isArray(stk.CallbackMetadata)
    ) return false;
    const metadata = stk.CallbackMetadata as Record<string, unknown>;
    if (!exactKeys(metadata, ["Item"]) || !Array.isArray(metadata.Item)) {
      return false;
    }
    for (const item of metadata.Item) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return false;
      }
      const row = item as Record<string, unknown>;
      // Reference data only: an unusable receipt (missing, null, empty,
      // whitespace, numeric, structured) must not stop a provider-confirmed
      // payment from settling, so its Value is exempt. Every other item keeps
      // the strict Name/Value rule.
      // Items this service does not read (Balance, future Daraja additions)
      // are exempt too: they must never block a confirmed success.
      const isReceipt = row.Name === RECEIPT_ITEM_NAME;
      const isRequired = typeof row.Name === "string" &&
        REQUIRED_ITEM_NAMES.has(row.Name);
      const valueOptional = isReceipt || !isRequired;
      if (
        !exactKeys(row, valueOptional ? ["Name"] : ["Name", "Value"], [
          "Value",
        ]) ||
        typeof row.Name !== "string" || !row.Name.trim() ||
        (!valueOptional &&
          !((typeof row.Value === "string" && row.Value.trim()) ||
            (typeof row.Value === "number" && Number.isFinite(row.Value))))
      ) {
        return false;
      }
    }
  }

  return (
    typeof stk.MerchantRequestID === "string" &&
    stk.MerchantRequestID.length > 0 &&
    stk.MerchantRequestID.length <= MAX_REFERENCE_LENGTH &&
    typeof stk.CheckoutRequestID === "string" &&
    stk.CheckoutRequestID.length > 0 &&
    stk.CheckoutRequestID.length <= MAX_REFERENCE_LENGTH &&
    typeof stk.ResultCode === "number" &&
    Number.isSafeInteger(stk.ResultCode) &&
    typeof stk.ResultDesc === "string"
  );
}

const REQUIRED_ITEM_NAMES = new Set([
  "Amount",
  "TransactionDate",
  "PhoneNumber",
]);

// Every non-zero Daraja ResultCode is a FINAL answer (Safaricom sends one
// callback per STK push), so none may stay "pending": 1032/1037/1031 are the
// customer cancelling or the prompt timing out; everything else (1 insufficient
// funds, 1001, 1019, 1025, 2001 ...) is a failure.
export function parsePaymentStatus(resultCode: number): string {
  switch (resultCode) {
    case 0:
      return "completed";
    case 1031:
    case 1032:
    case 1037:
      return "cancelled";
    default:
      return "failed";
  }
}

export function hasUsableSuccessMetadata(
  details: ReturnType<typeof extractMetadata>,
): boolean {
  return details !== null;
}

export function extractMetadata(callback: MpesaCallback) {
  const metadata = callback.Body.stkCallback.CallbackMetadata;
  if (!metadata || !Array.isArray(metadata.Item)) return null;

  // Amount, TransactionDate and PhoneNumber are the Daraja success shape.
  // MpesaReceiptNumber is REFERENCE DATA only (INV-SEC-036, round-3 ruling 1):
  // no credit decision may depend on it, so its absence or a malformed value
  // never makes a success unusable; it is simply not stored.
  const required = new Set(["Amount", "TransactionDate", "PhoneNumber"]);
  const known = new Set([...required, "MpesaReceiptNumber"]);
  const values = new Map<string, unknown>();
  for (const item of metadata.Item) {
    // Unknown items (e.g. Balance) are ignored, never fatal.
    if (!known.has(item.Name)) continue;
    if (item.Name === RECEIPT_ITEM_NAME) {
      // Reference data: a repeated receipt item is ignored, never fatal.
      if (!values.has(item.Name)) values.set(item.Name, item.Value);
      continue;
    }
    if (values.has(item.Name)) return null;
    values.set(item.Name, item.Value);
  }
  for (const name of required) if (!values.has(name)) return null;
  const amount = canonicalAuthenticatedProviderAmount(values.get("Amount"));
  const rawReceipt = values.get("MpesaReceiptNumber");
  const receipt = typeof rawReceipt === "string" && rawReceipt.trim()
    ? rawReceipt.trim()
    : undefined;
  const transactionDate = values.get("TransactionDate");
  const phoneNumber = values.get("PhoneNumber");
  if (
    !amount ||
    (typeof transactionDate !== "string" &&
      typeof transactionDate !== "number") ||
    !String(transactionDate).trim() ||
    (typeof phoneNumber !== "string" && typeof phoneNumber !== "number") ||
    !String(phoneNumber).trim()
  ) {
    return null;
  }

  return {
    amount,
    mpesaReceiptNumber: receipt,
    transactionDate: String(transactionDate),
    phoneNumber: String(phoneNumber),
  };
}
