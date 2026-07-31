export type MtnProviderEnv = {
  MTN_SUBSCRIPTION_KEY?: string;
  MTN_API_USER?: string;
  MTN_API_KEY?: string;
  MTN_USER_ID?: string;
  MTN_CALLBACK_URL?: string;
  MTN_ENVIRONMENT?: string;
};

export type MtnProviderConfig = {
  apiUser: string;
  apiKey: string;
  subscriptionKey: string;
  callbackUrl: string;
  environment: string;
};

export type MtnRequestToPay = {
  externalId: string;
  amount: number;
  phoneNumber: string;
  payerMessage: string;
  payeeNote: string;
};

type Fetcher = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

/** Resolve the documented provider contract without defaulting credentials. */
export function resolveMtnProviderConfig(
  env: MtnProviderEnv,
): MtnProviderConfig | null {
  const apiUser = env.MTN_API_USER?.trim();
  const apiKey = env.MTN_API_KEY?.trim();
  const subscriptionKey = env.MTN_SUBSCRIPTION_KEY?.trim();
  const callbackUrl = env.MTN_CALLBACK_URL?.trim();
  const environment = env.MTN_ENVIRONMENT?.trim();
  if (
    !apiUser || !apiKey || !subscriptionKey || !callbackUrl || !environment
  ) return null;

  try {
    const parsedCallback = new URL(callbackUrl);
    if (
      parsedCallback.protocol !== "https:" || parsedCallback.username ||
      parsedCallback.password
    ) return null;
  } catch {
    return null;
  }

  return {
    apiUser,
    apiKey,
    subscriptionKey,
    callbackUrl,
    environment,
  };
}

export function mtnBaseUrl(environment: string): string {
  return environment === "sandbox"
    ? "https://sandbox.momodeveloper.mtn.com"
    : "https://proxy.momoapi.mtn.com";
}

/** Exchange an API user/key for OAuth, then submit one request-to-pay. */
export async function sendMtnRequestToPay(
  fetcher: Fetcher,
  config: MtnProviderConfig,
  request: MtnRequestToPay,
): Promise<Response> {
  const baseUrl = mtnBaseUrl(config.environment);
  const tokenResponse = await fetcher(`${baseUrl}/collection/token/`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${config.apiUser}:${config.apiKey}`)}`,
      "Ocp-Apim-Subscription-Key": config.subscriptionKey,
    },
  });
  if (!tokenResponse.ok) {
    throw new Error(`MTN token exchange failed (${tokenResponse.status})`);
  }
  const tokenPayload = await tokenResponse.json() as { access_token?: unknown };
  const accessToken = typeof tokenPayload.access_token === "string"
    ? tokenPayload.access_token.trim()
    : "";
  if (!accessToken) {
    throw new Error("MTN token exchange returned no access token");
  }

  return await fetcher(`${baseUrl}/collection/v1_0/requesttopay`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "X-Reference-Id": request.externalId,
      "X-Target-Environment": config.environment,
      "Ocp-Apim-Subscription-Key": config.subscriptionKey,
      "X-Callback-Url": config.callbackUrl,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: String(request.amount),
      currency: "UGX",
      externalId: request.externalId,
      payer: {
        partyIdType: "MSISDN",
        partyId: request.phoneNumber,
      },
      payerMessage: request.payerMessage,
      payeeNote: request.payeeNote,
    }),
  });
}
