import { canonicalAuthenticatedProviderAmount } from "../_shared/mobile-money-payment-state.ts";

// M-Pesa callback payload shape, structural validation and metadata
// extraction. Split from index.ts; index.ts re-exports the public names.

export interface MpesaCallbackItem {
  Name: string;
  Value: string | number;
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
      if (
        !exactKeys(row, ["Name", "Value"]) ||
        typeof row.Name !== "string" || !row.Name.trim() ||
        !((typeof row.Value === "string" && row.Value.trim()) ||
          (typeof row.Value === "number" && Number.isFinite(row.Value)))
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

export function parsePaymentStatus(resultCode: number): string {
  switch (resultCode) {
    case 0:
      return "completed";
    case 1032:
    case 1037:
      return "cancelled";
    case 1:
    case 2001:
      return "failed";
    default:
      return "pending";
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

  const required = new Set([
    "Amount",
    "MpesaReceiptNumber",
    "TransactionDate",
    "PhoneNumber",
  ]);
  if (metadata.Item.length !== required.size) return null;
  const values = new Map<string, string | number>();
  for (const item of metadata.Item) {
    if (!required.has(item.Name) || values.has(item.Name)) return null;
    values.set(item.Name, item.Value);
  }
  const amount = canonicalAuthenticatedProviderAmount(values.get("Amount"));
  const receipt = values.get("MpesaReceiptNumber");
  const transactionDate = values.get("TransactionDate");
  const phoneNumber = values.get("PhoneNumber");
  if (
    !amount || typeof receipt !== "string" || !receipt.trim() ||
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
    mpesaReceiptNumber: receipt.trim(),
    transactionDate: String(transactionDate),
    phoneNumber: String(phoneNumber),
  };
}
