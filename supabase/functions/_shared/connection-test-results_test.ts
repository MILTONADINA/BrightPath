// INV-SEC-042: the 200 result bodies of the five provider connection-test edge
// functions (message text, `configured` flag, success fields) are pinned
// literally, so renaming a message or dropping a field fails a spec.
//
// Run: bash scripts/test-edge-functions.sh \
//   supabase/functions/_shared/connection-test-results_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleTestEmailConnection } from "../test-email-connection/index.ts";
import { handleTestMpesaConnection } from "../test-mpesa-connection/index.ts";
import { handleTestSmsConnection } from "../test-sms-connection/index.ts";
import { handleTestStripeConnection } from "../test-stripe-connection/index.ts";
import { handleTestWhatsappConnection } from "../test-whatsapp-connection/index.ts";

const realFetch = globalThis.fetch;
const noLimit = () => Promise.resolve(null);

/** Provider host fragment -> HTTP status and JSON body the stub answers. */
type Providers = Record<string, { status: number; body?: unknown }>;

const PLATFORM_ENV = [
  "STRIPE_SECRET_KEY",
  "RESEND_API_KEY",
  "SENDGRID_API_KEY",
  "MPESA_CONSUMER_KEY",
  "MPESA_CONSUMER_SECRET",
  "MPESA_ENVIRONMENT",
  "AFRICASTALKING_API_KEY",
  "AFRICASTALKING_USERNAME",
  "INFOBIP_API_KEY",
  "INFOBIP_BASE_URL",
  "WHATSAPP_ACCESS_TOKEN",
  "WHATSAPP_PHONE_NUMBER_ID",
];

interface Result {
  status: number;
  body: unknown;
  contentType: string | null;
  allowOrigin: string | null;
}

/** Runs a handler as a platform admin with the given env and provider stubs. */
async function run(
  handle: (
    req: Request,
    limiter: typeof noLimit,
  ) => Promise<Response>,
  options: {
    env?: Record<string, string>;
    providers?: Providers;
    body?: Record<string, unknown>;
  } = {},
): Promise<Result> {
  Deno.env.set("SUPABASE_URL", "https://stub.supabase.co");
  Deno.env.set("SUPABASE_ANON_KEY", "anon-stub-key");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-stub-key");
  for (const name of PLATFORM_ENV) Deno.env.delete(name);
  for (const [name, value] of Object.entries(options.env ?? {})) {
    Deno.env.set(name, value);
  }
  const json = (body: unknown, status = 200) =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );
  globalThis.fetch = ((input: Request | URL | string, init?: RequestInit) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;
    if (url.includes("/auth/v1/user")) return json({ id: "user-1" });
    if (url.includes("/rest/v1/profiles")) {
      return json([{ tenant_id: "tenant-1", status: "active" }]);
    }
    if (url.includes("/rest/v1/tenants")) {
      return json([{ status: "active", is_active: true }]);
    }
    if (url.includes("/rest/v1/user_roles")) {
      // The platform-admin count query: exactly one tenant-less grant.
      return Promise.resolve(
        new Response(null, {
          status: 200,
          headers: { "content-range": "*/1" },
        }),
      );
    }
    for (const [host, answer] of Object.entries(options.providers ?? {})) {
      if (url.includes(host)) return json(answer.body ?? {}, answer.status);
    }
    throw new Error(`unexpected fetch ${url} ${init?.method ?? "GET"}`);
  }) as typeof fetch;
  try {
    const response = await handle(
      new Request("https://fn.local/test", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-user",
          "Content-Type": "application/json",
          origin: "http://localhost:8080",
        },
        body: JSON.stringify(options.body ?? {}),
      }),
      noLimit,
    );
    return {
      status: response.status,
      body: await response.json(),
      contentType: response.headers.get("Content-Type"),
      allowOrigin: response.headers.get("Access-Control-Allow-Origin"),
    };
  } finally {
    globalThis.fetch = realFetch;
    for (const name of PLATFORM_ENV) Deno.env.delete(name);
  }
}

async function expect200(
  result: Promise<Result>,
  expected: Record<string, unknown>,
) {
  const got = await result;
  assertEquals(got.status, 200);
  assertEquals(got.contentType, "application/json");
  assertEquals(got.allowOrigin, "http://localhost:8080");
  assertEquals(got.body, expected);
}

// ---- Stripe ---------------------------------------------------------------

Deno.test("INV-SEC-042: test-stripe-connection pins the unconfigured 200 body", async () => {
  await expect200(run(handleTestStripeConnection), {
    success: false,
    configured: false,
    message: "Stripe credentials not configured",
  });
});

Deno.test("INV-SEC-042: test-stripe-connection pins the success 200 body", async () => {
  const account = (extra: Record<string, unknown>) => ({
    providers: {
      "api.stripe.com": {
        status: 200,
        body: { id: "acct_1", object: "account", country: "KE", ...extra },
      },
    },
    env: { STRIPE_SECRET_KEY: "sk_test_stub" },
  });
  await expect200(
    run(
      handleTestStripeConnection,
      account({ business_profile: { name: "Acme School" }, email: "a@b.co" }),
    ),
    {
      success: true,
      configured: true,
      message: "Stripe connection successful",
      account_name: "Acme School",
      country: "KE",
    },
  );
  await expect200(
    run(
      handleTestStripeConnection,
      account({ business_profile: { name: null }, email: "a@b.co" }),
    ),
    {
      success: true,
      configured: true,
      message: "Stripe connection successful",
      account_name: "a@b.co",
      country: "KE",
    },
  );
});

Deno.test("INV-SEC-042: test-stripe-connection pins the failed-request 200 body", async () => {
  await expect200(
    run(handleTestStripeConnection, {
      providers: {
        "api.stripe.com": {
          status: 401,
          body: { error: { type: "invalid_request_error", message: "no" } },
        },
      },
      env: { STRIPE_SECRET_KEY: "sk_test_stub" },
    }),
    {
      success: false,
      configured: true,
      message: "Stripe connection failed",
      error: "Connection test failed",
    },
  );
});

// ---- M-Pesa ---------------------------------------------------------------

const MPESA_BODY = { consumer_key: "key", consumer_secret: "secret" };

Deno.test("INV-SEC-042: test-mpesa-connection pins the unconfigured 200 body", async () => {
  await expect200(run(handleTestMpesaConnection), {
    success: false,
    configured: false,
    message: "M-Pesa credentials not configured",
    environment: "simulation",
  });
});

Deno.test("INV-SEC-042: test-mpesa-connection pins the success and failure 200 bodies", async () => {
  await expect200(
    run(handleTestMpesaConnection, {
      body: MPESA_BODY,
      providers: {
        "safaricom.co.ke": { status: 200, body: { expires_in: "3599" } },
      },
    }),
    {
      success: true,
      configured: true,
      environment: "sandbox",
      message: "M-Pesa connection successful",
      token_expires_in: "3599",
    },
  );
  await expect200(
    run(handleTestMpesaConnection, {
      body: { ...MPESA_BODY, environment: "production" },
      providers: {
        "safaricom.co.ke": { status: 200, body: { expires_in: "3599" } },
      },
    }),
    {
      success: true,
      configured: true,
      environment: "production",
      message: "M-Pesa connection successful",
      token_expires_in: "3599",
    },
  );
  await expect200(
    run(handleTestMpesaConnection, {
      body: { ...MPESA_BODY, is_sandbox: true },
      providers: { "safaricom.co.ke": { status: 401 } },
    }),
    {
      success: false,
      configured: true,
      environment: "sandbox",
      message: "M-Pesa connection failed",
      error: "Connection test failed",
    },
  );
});

// ---- Email ----------------------------------------------------------------

Deno.test("INV-SEC-042: test-email-connection pins the unconfigured 200 body", async () => {
  await expect200(run(handleTestEmailConnection), {
    success: false,
    configured: false,
    message: "No email provider configured",
  });
});

Deno.test("INV-SEC-042: test-email-connection pins the success and failure 200 bodies", async () => {
  await expect200(
    run(handleTestEmailConnection, {
      env: { RESEND_API_KEY: "re_stub" },
      providers: { "api.resend.com": { status: 200 } },
    }),
    {
      success: true,
      configured: true,
      provider: "resend",
      message: "Email connection successful",
    },
  );
  await expect200(
    run(handleTestEmailConnection, {
      env: { RESEND_API_KEY: "re_stub", SENDGRID_API_KEY: "sg_stub" },
      providers: {
        "api.resend.com": { status: 401 },
        "api.sendgrid.com": { status: 200 },
      },
    }),
    {
      success: true,
      configured: true,
      provider: "sendgrid",
      message: "Email connection successful",
    },
  );
  await expect200(
    run(handleTestEmailConnection, {
      env: { RESEND_API_KEY: "re_stub" },
      providers: { "api.resend.com": { status: 401 } },
    }),
    {
      success: false,
      configured: true,
      message: "Email connection test failed",
    },
  );
});

// ---- WhatsApp -------------------------------------------------------------

const WHATSAPP_BODY = { access_token: "token", phone_number_id: "123" };

Deno.test("INV-SEC-042: test-whatsapp-connection pins the unconfigured 200 body", async () => {
  await expect200(run(handleTestWhatsappConnection), {
    success: false,
    configured: false,
    message: "WhatsApp credentials not configured",
  });
});

Deno.test("INV-SEC-042: test-whatsapp-connection pins the success and failure 200 bodies", async () => {
  await expect200(
    run(handleTestWhatsappConnection, {
      body: WHATSAPP_BODY,
      providers: { "graph.facebook.com": { status: 200 } },
    }),
    {
      success: true,
      configured: true,
      message: "WhatsApp connection successful",
    },
  );
  await expect200(
    run(handleTestWhatsappConnection, {
      body: WHATSAPP_BODY,
      providers: { "graph.facebook.com": { status: 400 } },
    }),
    {
      success: false,
      configured: true,
      message: "WhatsApp connection test failed",
    },
  );
});

// ---- SMS (the handler passes the probe result through as a 200) ------------

Deno.test("INV-SEC-042: test-sms-connection passes the probe result through as an exact 200 body", async () => {
  await expect200(run(handleTestSmsConnection), {
    success: false,
    configured: false,
    message: "No SMS provider configured",
  });
  await expect200(
    run(handleTestSmsConnection, {
      body: { api_key: "key", username: "sandbox" },
      providers: { "api.africastalking.com": { status: 200 } },
    }),
    {
      success: true,
      configured: true,
      provider: "africas_talking",
      message: "SMS connection successful",
    },
  );
  await expect200(
    run(handleTestSmsConnection, {
      body: { api_key: "key", username: "sandbox" },
      providers: { "api.africastalking.com": { status: 401 } },
    }),
    {
      success: false,
      configured: true,
      message: "SMS connection test failed",
    },
  );
});
