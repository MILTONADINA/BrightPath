// INV-SEC-044: the probe percent-encodes the username and account_sid it
// places in a provider URL.
// Provider-probe logic for test-sms-connection, extracted so it is unit-testable
// without the top-level serve() side effect.
//
// The platform Settings "Test SMS Connection" diagnostic must validate EVERY
// supported provider, not only Africa's Talking. send-sms/index.ts implements
// both Africa's Talking and Infobip; an Infobip-only deployment was previously
// reported as a failure because there was no Infobip probe branch here.
//
// Infobip is only usable when BOTH INFOBIP_API_KEY and INFOBIP_BASE_URL are set
// (mirrors send-sms which sends via Infobip only `if (infobipApiKey && infobipBaseUrl)`),
// so an api-key-without-base-url is treated as "not configured" to match send.

export type SmsProbeResult =
  | { success: false; configured: false; message: string }
  | { success: true; configured: true; provider: string; message: string }
  | { success: false; configured: true; message: string };

export interface SmsProbeEnv {
  africasTalkingKey?: string;
  africasTalkingUsername?: string;
  infobipKey?: string;
  infobipBaseUrl?: string;
  // Twilio is selectable in the Settings SMS dialog (account_sid/auth_token).
  // Probed here so choosing Twilio and entering valid creds is truthfully
  // validated instead of always reporting a failure.
  twilioAccountSid?: string;
  twilioAuthToken?: string;
}

const SUCCESS = "SMS connection successful";

export async function probeSms(
  env: SmsProbeEnv,
  fetchFn: typeof fetch = fetch,
): Promise<SmsProbeResult> {
  const atUsable = !!env.africasTalkingKey;
  // Infobip requires BOTH key and base url to send (mirror send-sms).
  const infobipUsable = !!(env.infobipKey && env.infobipBaseUrl);
  // Twilio requires BOTH the account SID and the auth token.
  const twilioUsable = !!(env.twilioAccountSid && env.twilioAuthToken);

  if (!atUsable && !infobipUsable && !twilioUsable) {
    return {
      success: false,
      configured: false,
      message: "No SMS provider configured",
    };
  }

  // Africa's Talking
  if (atUsable) {
    const username = env.africasTalkingUsername || "sandbox";
    try {
      const response = await fetchFn(
        `https://api.africastalking.com/version1/user?username=${
          encodeURIComponent(username)
        }`,
        {
          headers: {
            apiKey: env.africasTalkingKey!,
            Accept: "application/json",
          },
        },
      );
      if (response.ok) {
        return {
          success: true,
          configured: true,
          provider: "africas_talking",
          message: SUCCESS,
        };
      }
    } catch (_e) {
      /* ignore — fall through to the next provider / failure */
    }
  }

  // Infobip (authenticated lightweight GET against the account balance endpoint)
  if (infobipUsable) {
    try {
      const response = await fetchFn(
        `${env.infobipBaseUrl}/account/1/balance`,
        {
          headers: {
            Authorization: `App ${env.infobipKey}`,
            Accept: "application/json",
          },
        },
      );
      if (response.ok) {
        return {
          success: true,
          configured: true,
          provider: "infobip",
          message: SUCCESS,
        };
      }
    } catch (_e) {
      /* ignore — fall through to the next provider / failure */
    }
  }

  // Twilio (authenticated GET against the account resource with Basic auth —
  // a 200 confirms the account SID + auth token are valid credentials).
  if (twilioUsable) {
    try {
      const authString = btoa(
        `${env.twilioAccountSid}:${env.twilioAuthToken}`,
      );
      const response = await fetchFn(
        `https://api.twilio.com/2010-04-01/Accounts/${
          encodeURIComponent(env.twilioAccountSid!)
        }.json`,
        {
          headers: {
            Authorization: `Basic ${authString}`,
            Accept: "application/json",
          },
        },
      );
      if (response.ok) {
        return {
          success: true,
          configured: true,
          provider: "twilio",
          message: SUCCESS,
        };
      }
    } catch (_e) {
      /* ignore — fall through to failure */
    }
  }

  return {
    success: false,
    configured: true,
    message: "SMS connection test failed",
  };
}
