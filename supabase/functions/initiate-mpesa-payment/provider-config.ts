export interface MpesaProviderConfig {
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  shortcode: string;
  callbackBaseUrl: string;
  environment: string;
}

type ProviderConfigResult =
  | { ok: true; config: MpesaProviderConfig }
  | { ok: false };

export function resolveMpesaProviderConfig(input: {
  consumerKey?: string;
  consumerSecret?: string;
  passkey?: string;
  shortcode?: string;
  callbackBaseUrl?: string | null;
  environment?: string;
}): ProviderConfigResult {
  const environment = input.environment?.trim() || "sandbox";
  const shortcode = input.shortcode?.trim() ||
    (environment === "sandbox" ? "174379" : "");
  const consumerKey = input.consumerKey?.trim();
  const consumerSecret = input.consumerSecret?.trim();
  const passkey = input.passkey?.trim();
  const callbackBaseUrl = input.callbackBaseUrl?.trim();

  if (
    !consumerKey || !consumerSecret || !passkey || !shortcode ||
    !callbackBaseUrl
  ) {
    return { ok: false };
  }
  return {
    ok: true,
    config: {
      consumerKey,
      consumerSecret,
      passkey,
      shortcode,
      callbackBaseUrl,
      environment,
    },
  };
}
