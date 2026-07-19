// Daraja auth primitives extracted from FinancialMpesaStatusService (Q-10):
// OAuth token fetch + STK password/timestamp generation. Logic unchanged —
// `this.mpesa*` fields are passed in as params so the service stays under limit.

export async function getMpesaAccessToken(
  baseUrl: string,
  consumerKey: string | undefined,
  consumerSecret: string | undefined,
): Promise<string> {
  const credentials = Buffer.from(`${consumerKey}:${consumerSecret}`).toString(
    'base64',
  );
  const res = await fetch(
    `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    {
      method: 'GET',
      headers: { Authorization: `Basic ${credentials}` },
      // Cap a reachable-but-hung Daraja host so it can't pin the serverless
      // invocation to undici's ~300s default (callers catch AbortError).
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      `M-Pesa OAuth token request failed (${res.status}): ${body}`,
    );
  }
  const json = (await res.json()) as { access_token: string };
  return json.access_token;
}

export function generateMpesaPassword(
  shortcode: string,
  passkey: string | undefined,
): { timestamp: string; password: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const timestamp =
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString(
    'base64',
  );
  return { timestamp, password };
}
