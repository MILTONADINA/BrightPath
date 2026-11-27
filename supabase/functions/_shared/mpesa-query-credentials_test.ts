// Credential selection for the Daraja STK re-query (INV-SEC-036): the
// initiating merchant is resolved server-side from the stored payment, keyed
// only by the CheckoutRequestID. Platform credentials remain for subscriptions
// and for an unknown reference; every ambiguous or unusable fee case fails
// closed as a retryable configuration error.
import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  type CredentialDb,
  type CredentialDbQuery,
  resolveMpesaQueryEnv,
} from "./mpesa-query-credentials.ts";
import {
  MpesaQueryConfigError,
  MpesaStatusUnavailableError,
} from "./mpesa-stk-query.ts";
import { encryptGatewaySettingsForTest } from "../mpesa-webhook/test-support.ts";

const CHECKOUT = "ws_CO_260720261200001234567890";
const KEY = "tenant-mpesa-test-key-32-characters-long";
const TENANT_A = "11111111-1111-1111-1111-111111111111";
const TENANT_B = "22222222-2222-2222-2222-222222222222";
const PLATFORM_ENV = {
  MPESA_CONSUMER_KEY: "platform-key",
  MPESA_CONSUMER_SECRET: "platform-secret",
  MPESA_PASSKEY: "platform-passkey",
  MPESA_SHORTCODE: "174379",
  MPESA_ENVIRONMENT: "sandbox",
};
const CREDS_A = {
  consumer_key: "tenant-a-key",
  consumer_secret: "tenant-a-secret",
  passkey: "tenant-a-passkey",
  business_shortcode: "600100",
};
const CREDS_B = {
  consumer_key: "tenant-b-key",
  consumer_secret: "tenant-b-secret",
  passkey: "tenant-b-passkey",
  business_shortcode: "600200",
};

type Row = Record<string, unknown>;

/**
 * Read-only fake honouring eq filters and limit. `failTable` makes that table's
 * read resolve with an error, as supabase-js does (it never throws).
 */
function fakeDb(
  tables: Record<string, Row[]>,
  failTable?: string,
): CredentialDb {
  return {
    from(table: string) {
      return {
        select() {
          const filters: Array<[string, unknown]> = [];
          let max = Number.POSITIVE_INFINITY;
          const query: CredentialDbQuery = {
            eq(column, value) {
              filters.push([column, value]);
              return query;
            },
            limit(count) {
              max = count;
              return query;
            },
            then(onfulfilled, onrejected) {
              const result = table === failTable
                ? { data: null, error: { message: "read down" } }
                : {
                  data: (tables[table] ?? [])
                    .filter((row) => filters.every(([c, v]) => row[c] === v))
                    .slice(0, max),
                  error: null,
                };
              return Promise.resolve(result).then(onfulfilled, onrejected);
            },
          };
          return query;
        },
      };
    },
  };
}

const feeRow = (tenant: string | null = TENANT_A, extra: Row = {}): Row => ({
  id: "pay-1",
  tenant_id: tenant,
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
  ...extra,
});

const subRow: Row = {
  id: "sub-1",
  tenant_id: TENANT_A,
  payment_reference: CHECKOUT,
  payment_method: "mpesa",
};

async function gatewayRow(
  tenant: string,
  creds: Record<string, unknown> | null,
  extra: Row = {},
  encryptionKey = KEY,
): Promise<Row> {
  return {
    tenant_id: tenant,
    gateway: "mpesa",
    settings: creds
      ? { _enc: await encryptGatewaySettingsForTest(creds, encryptionKey) }
      : {},
    is_active: true,
    test_mode: true,
    ...extra,
  };
}

/** Resolve with an explicit ENCRYPTION_KEY value (undefined means unset). */
function resolveWithKey(
  tables: Record<string, Row[]>,
  encryptionKey: string | undefined,
  failTable?: string,
) {
  return resolveMpesaQueryEnv({
    db: fakeDb(tables, failTable),
    checkoutRequestId: CHECKOUT,
    platformEnv: PLATFORM_ENV,
    encryptionKey,
  });
}

function resolve(tables: Record<string, Row[]>, failTable?: string) {
  return resolveWithKey(tables, KEY, failTable);
}

const MERCHANT = "29115-34620561-1";
/** The server-written initiation identity a genuine fee row carries. */
const INITIATED = {
  metadata: { provider_outcome: "accepted", merchant_request_id: MERCHANT },
};

/** Resolve as the webhook does, with the callback's MerchantRequestID. */
function resolveCallback(
  tables: Record<string, Row[]>,
  merchantRequestId: string | null = MERCHANT,
) {
  return resolveMpesaQueryEnv({
    db: fakeDb(tables),
    checkoutRequestId: CHECKOUT,
    merchantRequestId: merchantRequestId ?? undefined,
    platformEnv: PLATFORM_ENV,
    encryptionKey: KEY,
  });
}

Deno.test("an unknown CheckoutRequestID keeps the platform env (unchanged behaviour)", async () => {
  assertEquals(await resolve({}), PLATFORM_ENV);
});

Deno.test("a subscription payment is verified with the platform env, never a tenant gateway", async () => {
  const env = await resolve({
    subscription_payments: [subRow],
    payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
  });
  assertEquals(env, PLATFORM_ENV);
});

Deno.test("a fee payment resolves its tenant's decrypted M-Pesa credentials, sandbox when test_mode is true", async () => {
  const env = await resolve({
    payments: [feeRow()],
    payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
  });
  assertEquals(env, {
    MPESA_CONSUMER_KEY: "tenant-a-key",
    MPESA_CONSUMER_SECRET: "tenant-a-secret",
    MPESA_PASSKEY: "tenant-a-passkey",
    MPESA_SHORTCODE: "600100",
    MPESA_ENVIRONMENT: "sandbox",
  });
});

Deno.test("test_mode false selects production; a NULL test_mode keeps the backend default of sandbox", async () => {
  const live = await resolve({
    payments: [feeRow()],
    payment_gateway_settings: [
      await gatewayRow(TENANT_A, CREDS_A, { test_mode: false }),
    ],
  });
  assertEquals(live.MPESA_ENVIRONMENT, "production");
  const defaulted = await resolve({
    payments: [feeRow()],
    payment_gateway_settings: [
      await gatewayRow(TENANT_A, CREDS_A, { test_mode: null }),
    ],
  });
  assertEquals(defaulted.MPESA_ENVIRONMENT, "sandbox");
});

Deno.test("tenant A's checkout resolves tenant A's credentials even when tenant B's row is present", async () => {
  const env = await resolve({
    payments: [feeRow(TENANT_A)],
    payment_gateway_settings: [
      await gatewayRow(TENANT_B, CREDS_B),
      await gatewayRow(TENANT_A, CREDS_A),
    ],
  });
  assertEquals(env.MPESA_CONSUMER_KEY, "tenant-a-key");
  assertEquals(env.MPESA_SHORTCODE, "600100");
});

Deno.test("tenant A's checkout never resolves tenant B's credentials when A has no M-Pesa row", async () => {
  await assertRejects(
    async () =>
      resolve({
        payments: [feeRow(TENANT_A)],
        payment_gateway_settings: [await gatewayRow(TENANT_B, CREDS_B)],
      }),
    MpesaQueryConfigError,
  );
});

Deno.test("the same reference held by fee payments of two tenants is refused, never resolved to either", async () => {
  await assertRejects(
    async () =>
      resolve({
        payments: [feeRow(TENANT_A), feeRow(TENANT_B, { id: "pay-2" })],
        payment_gateway_settings: [
          await gatewayRow(TENANT_A, CREDS_A),
          await gatewayRow(TENANT_B, CREDS_B),
        ],
      }),
    MpesaQueryConfigError,
  );
});

Deno.test("the same reference in the same tenant's fee rows resolves that one tenant", async () => {
  const env = await resolve({
    payments: [feeRow(TENANT_A), feeRow(TENANT_A, { id: "pay-2" })],
    payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
  });
  assertEquals(env.MPESA_CONSUMER_KEY, "tenant-a-key");
});

Deno.test("a planted row in another tenant can neither block nor redirect the genuine checkout (round 23 identity)", async () => {
  // Tenant B plants a manual fee row carrying tenant A's in-flight reference.
  const tables = {
    payments: [
      feeRow(TENANT_B, { id: "planted" }),
      feeRow(TENANT_A, { id: "genuine", ...INITIATED }),
    ],
    payment_gateway_settings: [
      await gatewayRow(TENANT_A, CREDS_A),
      await gatewayRow(TENANT_B, CREDS_B),
    ],
  };
  const env = await resolveCallback(tables);
  assertEquals(env.MPESA_CONSUMER_KEY, "tenant-a-key");
  assertEquals(env.MPESA_SHORTCODE, "600100");
});

Deno.test("a shared reference whose callback MerchantRequestID matches no stored identity is refused, never resolved to either tenant", async () => {
  const tables = {
    payments: [
      feeRow(TENANT_B, { id: "planted" }),
      feeRow(TENANT_A, { id: "genuine", ...INITIATED }),
    ],
    payment_gateway_settings: [
      await gatewayRow(TENANT_A, CREDS_A),
      await gatewayRow(TENANT_B, CREDS_B),
    ],
  };
  await assertRejects(
    () => resolveCallback(tables, "forged-merchant-id"),
    MpesaQueryConfigError,
  );
  await assertRejects(
    () => resolveCallback(tables, null),
    MpesaQueryConfigError,
  );
});

Deno.test("a stored identity that was never provider-accepted does not identify a row", async () => {
  const tables = {
    payments: [
      feeRow(TENANT_B, { id: "planted" }),
      feeRow(TENANT_A, {
        id: "genuine",
        metadata: { provider_outcome: "rejected", merchant_request_id: MERCHANT },
      }),
    ],
    payment_gateway_settings: [
      await gatewayRow(TENANT_A, CREDS_A),
      await gatewayRow(TENANT_B, CREDS_B),
    ],
  };
  await assertRejects(() => resolveCallback(tables), MpesaQueryConfigError);
});

Deno.test("two rows carrying the same identity are refused as ambiguous", async () => {
  await assertRejects(
    async () =>
      resolveCallback({
        payments: [
          feeRow(TENANT_A, { id: "a", ...INITIATED }),
          feeRow(TENANT_B, { id: "b", ...INITIATED }),
        ],
        payment_gateway_settings: [
          await gatewayRow(TENANT_A, CREDS_A),
          await gatewayRow(TENANT_B, CREDS_B),
        ],
      }),
    MpesaQueryConfigError,
  );
});

Deno.test("an unidentified fee row sharing a subscription's reference keeps the platform env, never the fee row's tenant", async () => {
  const env = await resolveCallback({
    payments: [feeRow(TENANT_B)],
    subscription_payments: [subRow],
    payment_gateway_settings: [await gatewayRow(TENANT_B, CREDS_B)],
  });
  assertEquals(env, PLATFORM_ENV);
});

Deno.test("the identified fee row sharing a subscription's reference resolves its tenant", async () => {
  const env = await resolveCallback({
    payments: [feeRow(TENANT_A, INITIATED)],
    subscription_payments: [subRow],
    payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
  });
  assertEquals(env.MPESA_CONSUMER_KEY, "tenant-a-key");
});

Deno.test("a fee row with no tenant is refused, never resolved to the platform", async () => {
  await assertRejects(
    () => resolve({ payments: [feeRow(null)] }),
    MpesaQueryConfigError,
  );
});

Deno.test("a fee tenant with no gateway row, an inactive row or a second row is a configuration error", async () => {
  await assertRejects(
    () => resolve({ payments: [feeRow()] }),
    MpesaQueryConfigError,
  );
  await assertRejects(
    async () =>
      resolve({
        payments: [feeRow()],
        payment_gateway_settings: [
          await gatewayRow(TENANT_A, CREDS_A, { is_active: false }),
        ],
      }),
    MpesaQueryConfigError,
  );
  await assertRejects(
    async () =>
      resolve({
        payments: [feeRow()],
        payment_gateway_settings: [
          await gatewayRow(TENANT_A, CREDS_A),
          await gatewayRow(TENANT_A, CREDS_A),
        ],
      }),
    MpesaQueryConfigError,
  );
});

Deno.test("an active row with no stored credentials, or incomplete credentials, is a configuration error", async () => {
  await assertRejects(
    async () =>
      resolve({
        payments: [feeRow()],
        payment_gateway_settings: [await gatewayRow(TENANT_A, null)],
      }),
    MpesaQueryConfigError,
  );
  for (const field of Object.keys(CREDS_A)) {
    // Each field is blanked in turn; the error names no field by design.
    await assertRejects(
      async () =>
        resolve({
          payments: [feeRow()],
          payment_gateway_settings: [
            await gatewayRow(TENANT_A, { ...CREDS_A, [field]: "   " }),
          ],
        }),
      MpesaQueryConfigError,
    );
  }
});

Deno.test("a missing ENCRYPTION_KEY, or settings encrypted under another key, is a configuration error", async () => {
  const rows = {
    payments: [feeRow()],
    payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
  };
  await assertRejects(
    () => resolveWithKey(rows, undefined),
    MpesaQueryConfigError,
    "ENCRYPTION_KEY",
  );
  await assertRejects(
    () => resolveWithKey(rows, "another-key-of-at-least-32-characters-long"),
    MpesaQueryConfigError,
    "decrypted",
  );
});

Deno.test("a failed read is a retryable outage, never a configuration verdict", async () => {
  const rows = {
    payments: [feeRow()],
    subscription_payments: [],
    payment_gateway_settings: [await gatewayRow(TENANT_A, CREDS_A)],
  };
  for (
    const failTable of [
      "payments",
      "subscription_payments",
      "payment_gateway_settings",
    ]
  ) {
    const error = await resolve(rows, failTable).then(
      () => null,
      (caught: unknown) => caught,
    );
    assert(error instanceof MpesaStatusUnavailableError, failTable);
    assert(!(error instanceof MpesaQueryConfigError), failTable);
  }
});

Deno.test("error messages never carry a tenant id or a credential", async () => {
  const caught = await resolve({
    payments: [feeRow(TENANT_A)],
    payment_gateway_settings: [
      await gatewayRow(TENANT_A, { ...CREDS_A, passkey: "" }),
    ],
  }).then(() => "", (error: Error) => error.message);
  assert(!caught.includes(TENANT_A));
  assert(!caught.includes("tenant-a-"));
});
