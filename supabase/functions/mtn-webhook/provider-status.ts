import { mtnBaseUrl } from "../initiate-mtn-payment/provider.ts";

export interface MtnAuthoritativeStatus {
  referenceId: string;
  externalId?: string;
  status: string;
  reason?: string;
  financialTransactionId?: string;
  amount?: string;
  currency?: string;
}

const MTN_STATUSES = new Set([
  "PENDING",
  "SUCCESSFUL",
  "FAILED",
  "REJECTED",
  "TIMEOUT",
]);

function exactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean {
  const keys = Object.keys(value);
  return required.every((key) => keys.includes(key)) &&
    keys.every((key) => required.includes(key) || optional.includes(key));
}

function exactPositiveAmount(value: unknown): value is string {
  return typeof value === "string" && /^(?:0|[1-9]\d*)\.\d{2}$/.test(value) &&
    BigInt(value.replace(".", "")) > 0n;
}

export function decodeMtnAuthoritativeStatus(
  value: unknown,
  expectedReferenceId: string,
): MtnAuthoritativeStatus | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (
    !exactKeys(row, ["referenceId", "status"], [
      "externalId",
      "reason",
      "financialTransactionId",
      "amount",
      "currency",
    ]) || row.referenceId !== expectedReferenceId ||
    typeof row.status !== "string" || !MTN_STATUSES.has(row.status) ||
    (row.externalId !== undefined &&
      (typeof row.externalId !== "string" || !row.externalId)) ||
    (row.reason !== undefined && typeof row.reason !== "string") ||
    (row.financialTransactionId !== undefined &&
      (typeof row.financialTransactionId !== "string" ||
        !row.financialTransactionId))
  ) return null;
  if (
    row.status === "SUCCESSFUL" &&
    (!exactPositiveAmount(row.amount) ||
      typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency))
  ) {
    return null;
  }
  if (
    row.status !== "SUCCESSFUL" &&
    ((row.amount !== undefined && !exactPositiveAmount(row.amount)) ||
      (row.currency !== undefined &&
        (typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency))))
  ) {
    return null;
  }
  return value as MtnAuthoritativeStatus;
}

interface MtnStatusEnvironment {
  MTN_SUBSCRIPTION_KEY?: string;
  MTN_API_USER?: string;
  MTN_API_KEY?: string;
  MTN_ENVIRONMENT?: string;
}

export class MtnStatusVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MtnStatusVerificationError";
  }
}

/** Re-query MTN with server-owned credentials; callback headers are not auth. */
export async function queryAuthoritativeMtnStatus(
  referenceId: string,
  env: MtnStatusEnvironment,
  fetcher: typeof fetch = fetch,
): Promise<MtnAuthoritativeStatus> {
  const subscriptionKey = env.MTN_SUBSCRIPTION_KEY?.trim();
  const apiUser = env.MTN_API_USER?.trim();
  const apiKey = env.MTN_API_KEY?.trim();
  const environment = env.MTN_ENVIRONMENT?.trim();
  if (!subscriptionKey || !apiUser || !apiKey || !environment) {
    throw new MtnStatusVerificationError(
      "MTN status credentials are incomplete",
    );
  }

  const baseUrl = mtnBaseUrl(environment);
  let basic: string;
  try {
    basic = btoa(`${apiUser}:${apiKey}`);
  } catch {
    throw new MtnStatusVerificationError("MTN status credentials are invalid");
  }
  let tokenResponse: Response;
  try {
    tokenResponse = await fetcher(`${baseUrl}/collection/token/`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Ocp-Apim-Subscription-Key": subscriptionKey,
      },
    });
  } catch {
    throw new MtnStatusVerificationError("MTN token query was unavailable");
  }
  if (!tokenResponse.ok) {
    throw new MtnStatusVerificationError("MTN token query was rejected");
  }
  let accessToken = "";
  try {
    const payload = await tokenResponse.json() as Record<string, unknown>;
    if (
      !exactKeys(payload, ["access_token"], ["token_type", "expires_in"]) ||
      (payload.token_type !== undefined &&
        typeof payload.token_type !== "string") ||
      (payload.expires_in !== undefined &&
        (!Number.isSafeInteger(payload.expires_in) ||
          Number(payload.expires_in) <= 0))
    ) {
      throw new Error("invalid token envelope");
    }
    if (typeof payload.access_token === "string") {
      accessToken = payload.access_token.trim();
    }
  } catch {
    // handled by the empty-token branch below
  }
  if (!accessToken) {
    throw new MtnStatusVerificationError("MTN token response was invalid");
  }

  let response: Response;
  try {
    response = await fetcher(
      `${baseUrl}/collection/v1_0/requesttopay/${
        encodeURIComponent(referenceId)
      }`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-Target-Environment": environment,
          "Ocp-Apim-Subscription-Key": subscriptionKey,
        },
      },
    );
  } catch {
    throw new MtnStatusVerificationError("MTN status query was unavailable");
  }
  if (!response.ok) {
    throw new MtnStatusVerificationError("MTN status query was rejected");
  }
  let payload: Record<string, unknown>;
  try {
    payload = await response.json() as Record<string, unknown>;
  } catch {
    throw new MtnStatusVerificationError("MTN status response was invalid");
  }
  if (
    !exactKeys(payload, ["status"], [
      "externalId",
      "amount",
      "currency",
      "payer",
      "payerMessage",
      "payeeNote",
      "reason",
      "financialTransactionId",
    ]) || typeof payload.status !== "string" ||
    !MTN_STATUSES.has(payload.status) ||
    (payload.externalId !== undefined &&
      (typeof payload.externalId !== "string" || !payload.externalId)) ||
    (payload.reason !== undefined && typeof payload.reason !== "string") ||
    (payload.financialTransactionId !== undefined &&
      (typeof payload.financialTransactionId !== "string" ||
        !payload.financialTransactionId)) ||
    (payload.payerMessage !== undefined &&
      typeof payload.payerMessage !== "string") ||
    (payload.payeeNote !== undefined && typeof payload.payeeNote !== "string")
  ) {
    throw new MtnStatusVerificationError("MTN status response had no status");
  }
  if (payload.payer !== undefined) {
    if (
      !payload.payer || typeof payload.payer !== "object" ||
      Array.isArray(payload.payer)
    ) {
      throw new MtnStatusVerificationError("MTN status response was invalid");
    }
    const payer = payload.payer as Record<string, unknown>;
    if (
      !exactKeys(payer, ["partyIdType", "partyId"]) ||
      typeof payer.partyIdType !== "string" || !payer.partyIdType ||
      typeof payer.partyId !== "string" || !payer.partyId
    ) {
      throw new MtnStatusVerificationError("MTN status response was invalid");
    }
  }
  if (
    payload.status === "SUCCESSFUL" &&
    (!exactPositiveAmount(payload.amount) ||
      typeof payload.currency !== "string" ||
      !/^[A-Z]{3}$/.test(payload.currency))
  ) {
    throw new MtnStatusVerificationError(
      "MTN successful status had invalid money",
    );
  }
  if (
    payload.status !== "SUCCESSFUL" &&
    ((payload.amount !== undefined && !exactPositiveAmount(payload.amount)) ||
      (payload.currency !== undefined &&
        (typeof payload.currency !== "string" ||
          !/^[A-Z]{3}$/.test(payload.currency))))
  ) {
    throw new MtnStatusVerificationError("MTN status response was invalid");
  }
  return {
    referenceId,
    externalId: typeof payload.externalId === "string"
      ? payload.externalId
      : undefined,
    status: payload.status,
    reason: typeof payload.reason === "string" ? payload.reason : undefined,
    financialTransactionId: typeof payload.financialTransactionId === "string"
      ? payload.financialTransactionId
      : undefined,
    amount: typeof payload.amount === "string" ? payload.amount : undefined,
    currency: typeof payload.currency === "string"
      ? payload.currency
      : undefined,
  };
}
