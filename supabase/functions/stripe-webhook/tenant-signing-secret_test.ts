import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  decryptGatewaySettingsForWebhook,
  resolveStripeLifecycleAccountSecret,
  stripeModeFromPlatformSecret,
  StripeWebhookVerificationError,
  unverifiedStripePaymentReference,
  verifyStripeWebhookEvent,
} from "./tenant-signing-secret.ts";

const ENCRYPTION_KEY = "tenant-webhook-test-key-32-characters-long";
const TENANT_A = "11111111-1111-1111-1111-111111111111";
const TENANT_B = "22222222-2222-2222-2222-222222222222";

async function encryptGatewaySettings(
  settings: Record<string, unknown>,
  encryptionKey = ENCRYPTION_KEY,
): Promise<string> {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(encryptionKey),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: encoder.encode("brightpath-aes256-salt"),
      iterations: 100_000,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const iv = Uint8Array.from({ length: 16 }, (_, index) => index + 1);
  const ciphertextAndTag = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, tagLength: 128 },
      key,
      encoder.encode(JSON.stringify(settings)),
    ),
  );
  const ciphertext = ciphertextAndTag.slice(0, -16);
  const tag = ciphertextAndTag.slice(-16);
  const packed = new Uint8Array(iv.length + tag.length + ciphertext.length);
  packed.set(iv);
  packed.set(tag, iv.length);
  packed.set(ciphertext, iv.length + tag.length);
  return btoa(String.fromCharCode(...packed));
}

type SettingsRow = {
  tenant_id: string;
  gateway: string;
  is_active: boolean;
  test_mode?: unknown;
  settings: { _enc: string };
};

function fakeDb(options: {
  feeTenants?: string[];
  subscriptionTenants?: string[];
  settings?: SettingsRow[];
  errorTable?: string;
}) {
  const calls: Array<{
    table: string;
    filters: Record<string, unknown>;
    limit?: number;
  }> = [];
  const db = {
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const query = {
        select(_columns: string) {
          return query;
        },
        eq(column: string, value: unknown) {
          filters[column] = value;
          return query;
        },
        limit(limit: number) {
          calls.push({ table, filters: { ...filters }, limit });
          if (options.errorTable === table) {
            return Promise.resolve({
              data: null,
              error: { message: `${table} unavailable` },
            });
          }
          const tenants = table === "payments"
            ? options.feeTenants ?? []
            : options.subscriptionTenants ?? [];
          return Promise.resolve({
            data: tenants.map((tenant_id) => ({ tenant_id })),
            error: null,
          });
        },
        maybeSingle() {
          calls.push({ table, filters: { ...filters } });
          if (options.errorTable === table) {
            return Promise.resolve({
              data: null,
              error: { message: `${table} unavailable` },
            });
          }
          const matches = (options.settings ?? []).filter((row) =>
            row.tenant_id === filters.tenant_id &&
            row.gateway === filters.gateway
          );
          return Promise.resolve({
            data: matches.length === 1 ? matches[0] : null,
            error: matches.length > 1
              ? { message: "multiple settings rows" }
              : null,
          });
        },
      };
      return query;
    },
  };
  return { db, calls };
}

function eventBody(reference = "pi_tenant_a"): string {
  return JSON.stringify({
    id: "evt_tenant_a",
    type: "payment_intent.succeeded",
    data: { object: { id: reference, amount: 12_345 } },
  });
}

Deno.test("backend gateway ciphertext decrypts to the exact tenant config", async () => {
  const expected = {
    publishable_key: "pk_test_public",
    secret_key: "sk_test_private",
    webhook_secret: "whsec_tenant_a",
    is_test_mode: true,
  };
  const encrypted = await encryptGatewaySettings(expected);

  const actual = await decryptGatewaySettingsForWebhook(
    encrypted,
    ENCRYPTION_KEY,
  );

  assertEquals(actual, expected);
  assertEquals(Object.keys(actual).length, 4);
});

Deno.test("platform webhook verification remains the first path and reads no tenant rows", async () => {
  const fake = fakeDb({ errorTable: "payments" });
  const secrets: string[] = [];
  const result = await verifyStripeWebhookEvent({
    db: fake.db,
    body: eventBody("pi_platform"),
    signature: "sig_platform",
    platformSecret: "whsec_platform",
    platformLivemode: false,
    encryptionKey: ENCRYPTION_KEY,
    verify: (_body, signature, secret) => {
      secrets.push(secret);
      if (signature !== "sig_platform" || secret !== "whsec_platform") {
        return Promise.reject(new Error("bad signature"));
      }
      return Promise.resolve({
        id: "evt_platform",
        type: "invoice.paid",
        livemode: false,
      });
    },
  });

  assertEquals(result, {
    event: { id: "evt_platform", type: "invoice.paid", livemode: false },
    source: "platform",
    tenantId: null,
  });
  assertEquals(secrets, ["whsec_platform"]);
  assertEquals(fake.calls, []);
});

Deno.test("tenant-owned payment verifies with its stored endpoint secret", async () => {
  const encrypted = await encryptGatewaySettings({
    secret_key: "sk_test_tenant_a",
    webhook_secret: "whsec_tenant_a",
  });
  const fake = fakeDb({
    feeTenants: [TENANT_A],
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      test_mode: true,
      settings: { _enc: encrypted },
    }],
  });
  const secrets: string[] = [];

  const result = await verifyStripeWebhookEvent({
    db: fake.db,
    body: eventBody(),
    signature: "sig_tenant_a",
    platformSecret: "whsec_platform",
    encryptionKey: ENCRYPTION_KEY,
    verify: (_body, signature, secret) => {
      secrets.push(secret);
      if (signature === "sig_tenant_a" && secret === "whsec_tenant_a") {
        return Promise.resolve({
          id: "evt_tenant_a",
          accepted: true,
          livemode: false,
        });
      }
      return Promise.reject(new Error("bad signature"));
    },
  });

  assertEquals(result, {
    event: { id: "evt_tenant_a", accepted: true, livemode: false },
    source: "tenant",
    tenantId: TENANT_A,
  });
  assertEquals(secrets, ["whsec_platform", "whsec_tenant_a"]);
  assertEquals(fake.calls, [
    {
      table: "payments",
      filters: {
        payment_reference: "pi_tenant_a",
        payment_method: "stripe",
      },
      limit: 2,
    },
    {
      table: "payment_gateway_settings",
      filters: { tenant_id: TENANT_A, gateway: "stripe" },
    },
  ]);
});

Deno.test("tenant webhook verification rejects the opposite Stripe mode", async () => {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: "whsec_tenant_a",
  });
  const fake = fakeDb({
    feeTenants: [TENANT_A],
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      test_mode: true,
      settings: { _enc: encrypted },
    }],
  });

  await assertRejects(
    () =>
      verifyStripeWebhookEvent({
        db: fake.db,
        body: eventBody(),
        signature: "sig_tenant_a",
        platformSecret: null,
        encryptionKey: ENCRYPTION_KEY,
        verify: () =>
          Promise.resolve({ id: "evt_live_wrong_account", livemode: true }),
      }),
    StripeWebhookVerificationError,
    "Invalid signature",
  );
});

Deno.test("tenant webhook verification admits its persisted live mode", async () => {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: "whsec_tenant_a",
  });
  const fake = fakeDb({
    feeTenants: [TENANT_A],
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      test_mode: false,
      settings: { _enc: encrypted },
    }],
  });

  const result = await verifyStripeWebhookEvent({
    db: fake.db,
    body: eventBody(),
    signature: "sig_tenant_a",
    platformSecret: null,
    encryptionKey: ENCRYPTION_KEY,
    verify: () => Promise.resolve({ id: "evt_live", livemode: true }),
  });
  assertEquals(result.source, "tenant");
  assertEquals(result.event, { id: "evt_live", livemode: true });
});

Deno.test("tenant verification rejects missing, null, or nonboolean persisted mode", async () => {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: "whsec_tenant_a",
  });
  for (const test_mode of [undefined, null, "true", 1]) {
    const fake = fakeDb({
      feeTenants: [TENANT_A],
      settings: [{
        tenant_id: TENANT_A,
        gateway: "stripe",
        is_active: true,
        test_mode,
        settings: { _enc: encrypted },
      }],
    });
    const error = await assertRejects(
      () =>
        verifyStripeWebhookEvent({
          db: fake.db,
          body: eventBody(),
          signature: "sig_tenant",
          platformSecret: null,
          encryptionKey: ENCRYPTION_KEY,
          verify: () => Promise.resolve({ id: "evt", livemode: false }),
        }),
      StripeWebhookVerificationError,
      "settings mode is invalid",
    );
    assertEquals(error.status, 503);
  }
});

Deno.test("a platform-owned subscription reference never selects a tenant secret", async () => {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: "whsec_tenant_a",
  });
  const fake = fakeDb({
    subscriptionTenants: [TENANT_A],
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      settings: { _enc: encrypted },
    }],
  });
  const secrets: string[] = [];

  await assertRejects(
    () =>
      verifyStripeWebhookEvent({
        db: fake.db,
        body: eventBody(),
        signature: "sig_tenant_a",
        platformSecret: null,
        encryptionKey: ENCRYPTION_KEY,
        verify: (_body, _signature, secret) => {
          secrets.push(secret);
          return Promise.resolve({ id: "evt_subscription", livemode: false });
        },
      }),
    StripeWebhookVerificationError,
    "Invalid signature",
  );
  assertEquals(secrets, []);
  assertEquals(fake.calls.map((call) => call.table), [
    "payments",
  ]);
});

Deno.test("the platform endpoint authenticates its own subscription reference", async () => {
  const fake = fakeDb({ subscriptionTenants: [TENANT_A] });
  const result = await verifyStripeWebhookEvent({
    db: fake.db,
    body: eventBody(),
    signature: "sig_platform",
    platformSecret: "whsec_platform",
    platformLivemode: false,
    encryptionKey: ENCRYPTION_KEY,
    verify: () => Promise.resolve({ id: "evt_subscription", livemode: false }),
  });
  assertEquals(result.source, "platform");
  assertEquals(result.tenantId, null);
  assertEquals(fake.calls, []);
});

Deno.test("platform and tenant verification reject missing or nonboolean livemode", async () => {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: "whsec_tenant_a",
  });
  for (const livemode of [undefined, "false", null]) {
    const platform = fakeDb({});
    await assertRejects(
      () =>
        verifyStripeWebhookEvent({
          db: platform.db,
          body: eventBody(),
          signature: "sig_platform",
          platformSecret: "whsec_platform",
          platformLivemode: false,
          verify: () => Promise.resolve({ id: "evt_platform", livemode }),
        }),
      StripeWebhookVerificationError,
      "Invalid signature",
    );

    const tenant = fakeDb({
      feeTenants: [TENANT_A],
      settings: [{
        tenant_id: TENANT_A,
        gateway: "stripe",
        is_active: true,
        test_mode: true,
        settings: { _enc: encrypted },
      }],
    });
    await assertRejects(
      () =>
        verifyStripeWebhookEvent({
          db: tenant.db,
          body: eventBody(),
          signature: "sig_tenant",
          platformSecret: null,
          encryptionKey: ENCRYPTION_KEY,
          verify: () => Promise.resolve({ id: "evt_tenant", livemode }),
        }),
      StripeWebhookVerificationError,
      "Invalid signature",
    );
  }
});

Deno.test("platform Stripe key mode derivation is fail closed", () => {
  assertEquals(stripeModeFromPlatformSecret("sk_live_platform"), true);
  assertEquals(stripeModeFromPlatformSecret("sk_test_platform"), false);
  assertEquals(stripeModeFromPlatformSecret("rk_live_unknown"), null);
  assertEquals(stripeModeFromPlatformSecret(""), null);
  assertEquals(stripeModeFromPlatformSecret(null), null);
});

Deno.test("tenant lifecycle calls use the same verified tenant account, never the platform key", async () => {
  const encrypted = await encryptGatewaySettings({
    secret_key: "sk_test_tenant_a",
    webhook_secret: "whsec_tenant_a",
  });
  const fake = fakeDb({
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      test_mode: true,
      settings: { _enc: encrypted },
    }],
  });

  const secret = await resolveStripeLifecycleAccountSecret({
    db: fake.db,
    provenance: { source: "tenant", tenantId: TENANT_A },
    platformSecretKey: "sk_live_platform_wrong_account",
    encryptionKey: ENCRYPTION_KEY,
    expectedLivemode: false,
  });

  assertEquals(secret, "sk_test_tenant_a");
  assertEquals(fake.calls, [{
    table: "payment_gateway_settings",
    filters: { tenant_id: TENANT_A, gateway: "stripe" },
  }]);
});

Deno.test("platform lifecycle calls remain on the verified platform account", async () => {
  const fake = fakeDb({ errorTable: "payment_gateway_settings" });
  const secret = await resolveStripeLifecycleAccountSecret({
    db: fake.db,
    provenance: { source: "platform", tenantId: null },
    platformSecretKey: "sk_test_platform",
    encryptionKey: ENCRYPTION_KEY,
    expectedLivemode: false,
  });
  assertEquals(secret, "sk_test_platform");
  assertEquals(fake.calls, []);
});

Deno.test("lifecycle credentials must match the already-verified Stripe mode", async () => {
  for (const platformSecretKey of ["sk_live_wrong_mode", "rk_test_unknown"]) {
    await assertRejects(
      () =>
        resolveStripeLifecycleAccountSecret({
          db: fakeDb({}).db,
          provenance: { source: "platform", tenantId: null },
          platformSecretKey,
          encryptionKey: ENCRYPTION_KEY,
          expectedLivemode: false,
        }),
      StripeWebhookVerificationError,
      "credential mode is invalid",
    );
  }

  const encrypted = await encryptGatewaySettings({
    secret_key: "sk_live_wrong_mode",
  });
  const tenant = fakeDb({
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      test_mode: true,
      settings: { _enc: encrypted },
    }],
  });
  await assertRejects(
    () =>
      resolveStripeLifecycleAccountSecret({
        db: tenant.db,
        provenance: { source: "tenant", tenantId: TENANT_A },
        platformSecretKey: "sk_test_platform",
        encryptionKey: ENCRYPTION_KEY,
        expectedLivemode: false,
      }),
    StripeWebhookVerificationError,
    "credential mode is invalid",
  );
});

Deno.test("a tenant lifecycle account never falls back when its secret is unavailable", async () => {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: "whsec_tenant_a",
  });
  const fake = fakeDb({
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      test_mode: true,
      settings: { _enc: encrypted },
    }],
  });
  await assertRejects(
    () =>
      resolveStripeLifecycleAccountSecret({
        db: fake.db,
        provenance: { source: "tenant", tenantId: TENANT_A },
        platformSecretKey: "sk_test_platform_must_not_be_used",
        encryptionKey: ENCRYPTION_KEY,
        expectedLivemode: false,
      }),
    StripeWebhookVerificationError,
    "Tenant Stripe lifecycle account is unavailable",
  );
});

Deno.test("a different tenant secret cannot authenticate another tenant payment", async () => {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: "whsec_tenant_a",
  });
  const fake = fakeDb({
    feeTenants: [TENANT_A],
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      test_mode: true,
      settings: { _enc: encrypted },
    }],
  });
  const secrets: string[] = [];

  const error = await assertRejects(
    () =>
      verifyStripeWebhookEvent({
        db: fake.db,
        body: eventBody(),
        signature: "sig_from_tenant_b",
        platformSecret: "whsec_platform",
        encryptionKey: ENCRYPTION_KEY,
        verify: (_body, signature, secret) => {
          secrets.push(secret);
          if (
            signature === "sig_from_tenant_b" && secret === "whsec_tenant_b"
          ) {
            return Promise.resolve({ id: "forged" });
          }
          return Promise.reject(new Error("bad signature"));
        },
      }),
    StripeWebhookVerificationError,
    "Invalid signature",
  );

  assertEquals(error.status, 400);
  assertEquals(secrets, ["whsec_platform", "whsec_tenant_a"]);
  assertEquals(fake.calls.length, 2);
  assertEquals(fake.calls[1].filters.tenant_id, TENANT_A);
  assertEquals(
    fake.calls.some((call) => call.filters.tenant_id === TENANT_B),
    false,
  );
});

Deno.test("inactive tenant settings do not authorize an otherwise matching secret", async () => {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: "whsec_tenant_a",
  });
  const fake = fakeDb({
    feeTenants: [TENANT_A],
    settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: false,
      settings: { _enc: encrypted },
    }],
  });
  const secrets: string[] = [];

  await assertRejects(
    () =>
      verifyStripeWebhookEvent({
        db: fake.db,
        body: eventBody(),
        signature: "sig_tenant_a",
        platformSecret: "whsec_platform",
        encryptionKey: ENCRYPTION_KEY,
        verify: (_body, _signature, secret) => {
          secrets.push(secret);
          return Promise.reject(new Error("bad signature"));
        },
      }),
    StripeWebhookVerificationError,
    "Invalid signature",
  );
  assertEquals(secrets, ["whsec_platform"]);
  assertEquals(fake.calls.length, 2);
});

Deno.test("ambiguous provider references never guess between tenant accounts", async () => {
  const fake = fakeDb({ feeTenants: [TENANT_A, TENANT_B] });
  const secrets: string[] = [];

  await assertRejects(
    () =>
      verifyStripeWebhookEvent({
        db: fake.db,
        body: eventBody(),
        signature: "sig_tenant_a",
        platformSecret: "whsec_platform",
        encryptionKey: ENCRYPTION_KEY,
        verify: (_body, _signature, secret) => {
          secrets.push(secret);
          return Promise.reject(new Error("bad signature"));
        },
      }),
    StripeWebhookVerificationError,
    "Invalid signature",
  );
  assertEquals(secrets, ["whsec_platform"]);
  assertEquals(fake.calls.length, 1);
  assertEquals(fake.calls[0].limit, 2);
});

Deno.test("tenant secret resolution never reads the subscription domain", async () => {
  for (const subscriptionTenant of [TENANT_A, TENANT_B]) {
    const fake = fakeDb({
      feeTenants: [TENANT_A],
      subscriptionTenants: [subscriptionTenant],
    });
    const secrets: string[] = [];

    await assertRejects(
      () =>
        verifyStripeWebhookEvent({
          db: fake.db,
          body: eventBody("pi_cross_domain_poison"),
          signature: "sig_tenant_a",
          platformSecret: "whsec_platform",
          encryptionKey: ENCRYPTION_KEY,
          verify: (_body, _signature, secret) => {
            secrets.push(secret);
            return Promise.reject(new Error("bad signature"));
          },
        }),
      StripeWebhookVerificationError,
      "Invalid signature",
    );
    assertEquals(secrets, ["whsec_platform"]);
    assertEquals(fake.calls.map((call) => call.table), [
      "payments",
      "payment_gateway_settings",
    ]);
  }
});

Deno.test("tenant lookup errors fail closed as retryable verification outages", async () => {
  const fake = fakeDb({ errorTable: "payments" });
  const error = await assertRejects(
    () =>
      verifyStripeWebhookEvent({
        db: fake.db,
        body: eventBody(),
        signature: "sig_tenant_a",
        platformSecret: "whsec_platform",
        encryptionKey: ENCRYPTION_KEY,
        verify: () => Promise.reject(new Error("bad platform signature")),
      }),
    StripeWebhookVerificationError,
    "lookup failed",
  );
  assertEquals(error.status, 503);
  assertEquals(fake.calls.length, 1);
});

Deno.test("malformed unverified payload performs no tenant lookup", async () => {
  const fake = fakeDb({ errorTable: "payments" });
  const error = await assertRejects(
    () =>
      verifyStripeWebhookEvent({
        db: fake.db,
        body: "{not-json",
        signature: "sig_unknown",
        platformSecret: null,
        encryptionKey: ENCRYPTION_KEY,
        verify: () => Promise.reject(new Error("must not run")),
      }),
    StripeWebhookVerificationError,
    "Invalid signature",
  );
  assertEquals(error.status, 400);
  assertEquals(fake.calls, []);
  assertEquals(unverifiedStripePaymentReference("{not-json"), null);
});

Deno.test("handler routes all signed bodies through the dual-secret verifier", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(
    source.match(/await verifyStripeWebhookEvent\(/g)?.length ?? 0,
    1,
  );
  assertEquals(
    source.match(/constructEventAsync\(\s*body,\s*signature,\s*webhookSecret/g)
      ?.length ?? 0,
    0,
  );
  assertEquals(source.includes('Deno.env.get("ENCRYPTION_KEY")'), true);
});

Deno.test("handler carries verified account provenance into lifecycle calls and local tenant binding", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assertEquals(
    source.match(/await resolveStripeLifecycleAccountSecret\(/g)?.length ?? 0,
    1,
  );
  assertEquals(source.includes('source === "tenant"'), true);
  assertEquals(source.includes("verifiedTenantId"), true);
  assertEquals(source.includes("assertStripeWebhookTargetProvenance("), true);
  assertEquals(source.includes("expectedLivemode: event.livemode"), true);
});
