import { mtnBaseUrl } from "../initiate-mtn-payment/provider.ts";

export interface MtnAuthoritativeStatus {
  referenceId: string;
  externalId?: string;
  status: string;
  reason?: string;
  financialTransactionId?: string;
  amount?: unknown;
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
    const payload = await tokenResponse.json() as { access_token?: unknown };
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
  if (typeof payload.status !== "string" || !payload.status.trim()) {
    throw new MtnStatusVerificationError("MTN status response had no status");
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
    amount:
      typeof payload.amount === "string" || typeof payload.amount === "number"
        ? payload.amount
        : undefined,
  };
}
