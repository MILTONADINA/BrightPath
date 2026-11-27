import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleStripeWebhook, reconcileFeePayment } from "./index.ts";
import type {
  StripeFeeSettlementDb,
  StripeWebhookDependencies,
} from "./index.ts";

// SEC-F1 / SEC-F20: a webhook signed with tenant A's own Stripe endpoint
// secret must never change tenant B's fee payment, and webhook writes must
// merge (not replace) the reservation metadata.

const ENCRYPTION_KEY = "tenant-webhook-test-key-32-characters-long";
const TENANT_A = "11111111-1111-1111-1111-111111111111";
const TENANT_B = "22222222-2222-2222-2222-222222222222";
const TENANT_A_WHSEC = "whsec_tenant_a";

async function encryptGatewaySettings(
  settings: Record<string, unknown>,
): Promise<string> {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(ENCRYPTION_KEY),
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
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, tagLength: 128 },
      key,
      encoder.encode(JSON.stringify(settings)),
    ),
  );
  const ciphertext = sealed.slice(0, -16);
  const tag = sealed.slice(-16);
  const packed = new Uint8Array(iv.length + tag.length + ciphertext.length);
  packed.set(iv);
  packed.set(tag, iv.length);
  packed.set(ciphertext, iv.length + tag.length);
  return btoa(String.fromCharCode(...packed));
}

type Row = Record<string, unknown>;

/** Minimal PostgREST-shaped fake: eq filters, select/update/insert. */
function fakeDb(tables: Record<string, Row[]>) {
  const matches = (row: Row, filters: [string, unknown][]) =>
    filters.every(([column, value]) => row[column] === value);
  return {
    tables,
    from(table: string) {
      const rows = tables[table] ?? (tables[table] = []);
      const filters: [string, unknown][] = [];
      let patch: Row | null = null;
      const result = () => {
        const hit = rows.filter((row) => matches(row, filters));
        if (patch) { for (const row of hit) Object.assign(row, patch); }
        return hit.map((row) => ({ ...row }));
      };
      const query = {
        select(_columns?: string) {
          return query;
        },
        eq(column: string, value: unknown) {
          filters.push([column, value]);
          return query;
        },
        limit(_count: number) {
          return query;
        },
        update(values: Row) {
          patch = values;
          return query;
        },
        insert(row: Row) {
          rows.push({ ...row });
          return Promise.resolve({ data: null, error: null });
        },
        maybeSingle() {
          const hit = result();
          return Promise.resolve({ data: hit[0] ?? null, error: null });
        },
        // deno-lint-ignore no-explicit-any
        then(resolve: any, reject: any) {
          return Promise.resolve({ data: result(), error: null }).then(
            resolve,
            reject,
          );
        },
      };
      return query;
    },
  };
}

function victimPayment(): Row {
  return {
    id: "pay-b",
    tenant_id: TENANT_B,
    amount: "50.00",
    currency: "KES",
    invoice_id: "inv-b",
    payment_method: "stripe",
    payment_reference: "pi_B",
    status: "pending",
    metadata: { stripe_livemode: true, checkout_session_id: "cs_b" },
  };
}

function attackerPayment(): Row {
  return {
    id: "pay-a",
    tenant_id: TENANT_A,
    amount: "1.00",
    currency: "KES",
    invoice_id: "inv-a",
    payment_method: "stripe",
    payment_reference: "pi_A",
    status: "pending",
    metadata: { stripe_livemode: false, checkout_session_id: "cs_a" },
  };
}

async function deliverTenantASigned(
  db: ReturnType<typeof fakeDb>,
  event: Row,
): Promise<Response> {
  const names = [
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "STRIPE_WEBHOOK_SECRET",
    "STRIPE_SECRET_KEY",
    "ENCRYPTION_KEY",
  ];
  const previous = names.map((name) => [name, Deno.env.get(name)] as const);
  Deno.env.set("SUPABASE_URL", "https://supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-test");
  Deno.env.set("STRIPE_WEBHOOK_SECRET", "whsec_platform");
  Deno.env.set("STRIPE_SECRET_KEY", "sk_test_platform");
  Deno.env.set("ENCRYPTION_KEY", ENCRYPTION_KEY);
  const stripeClient = {
    webhooks: {
      constructEventAsync: (payload: string, _header: string, secret: string) =>
        secret === TENANT_A_WHSEC
          ? Promise.resolve(JSON.parse(payload))
          : Promise.reject(new Error("No signatures found")),
    },
    refunds: { list: () => Promise.reject(new Error("unused")) },
    charges: { retrieve: () => Promise.reject(new Error("unused")) },
  };
  const dependencies = {
    createClient: () => db,
    createMobileMoneySettlementClient: () => ({}),
    createCanonicalStripeSettlementClient: () => ({
      reconcileSubscription: () => Promise.resolve({ applied: false }),
    }),
    createStripeClient: () => stripeClient,
  } as unknown as Partial<StripeWebhookDependencies>;
  try {
    return await handleStripeWebhook(
      new Request("https://edge.test/stripe-webhook", {
        method: "POST",
        headers: { "stripe-signature": "signed-by-tenant-a" },
        body: JSON.stringify(event),
      }),
      dependencies,
    );
  } finally {
    for (const [name, value] of previous) {
      if (value === undefined) Deno.env.delete(name);
      else Deno.env.set(name, value);
    }
  }
}

async function tenantAWorld() {
  const encrypted = await encryptGatewaySettings({
    webhook_secret: TENANT_A_WHSEC,
    secret_key: "sk_test_tenant_a",
  });
  return fakeDb({
    payments: [attackerPayment(), victimPayment()],
    subscription_payments: [],
    webhook_logs: [],
    payment_gateway_settings: [{
      tenant_id: TENANT_A,
      gateway: "stripe",
      is_active: true,
      test_mode: true,
      settings: { _enc: encrypted },
    }],
  });
}

function intentEvent(type: string, object: Row): Row {
  return {
    id: `evt_${type}`,
    type,
    livemode: false,
    data: {
      object: {
        object: "payment_intent",
        amount: 1,
        currency: "kes",
        livemode: false,
        metadata: {},
        cancellation_reason: null,
        ...object,
      },
    },
  };
}

for (
  const type of ["payment_intent.canceled", "payment_intent.payment_failed"]
) {
  Deno.test(`SEC-F1/SEC-F20 ${type} signed by tenant A cannot write tenant B's payment`, async () => {
    const db = await tenantAWorld();
    const response = await deliverTenantASigned(
      db,
      intentEvent(type, { id: "pi_B", payment_intent: "pi_A" }),
    );
    await response.body?.cancel();
    const victim = db.tables.payments.find((row) => row.id === "pay-b")!;
    assertEquals(victim.status, "pending");
    assertEquals(victim.metadata, {
      stripe_livemode: true,
      checkout_session_id: "cs_b",
    });
    assertEquals(response.status >= 400, true);
  });
}

Deno.test("SEC-F1/SEC-F20 a genuine tenant cancellation still terminalizes its own payment and keeps reservation metadata", async () => {
  const db = await tenantAWorld();
  const response = await deliverTenantASigned(
    db,
    intentEvent("payment_intent.canceled", {
      id: "pi_A",
      cancellation_reason: "abandoned",
    }),
  );
  assertEquals(response.status, 200);
  await response.body?.cancel();
  const own = db.tables.payments.find((row) => row.id === "pay-a")!;
  assertEquals(own.status, "cancelled");
  assertEquals(own.metadata, {
    stripe_livemode: false,
    checkout_session_id: "cs_a",
    stripe_event_id: "evt_payment_intent.canceled",
    cancellation_reason: "abandoned",
  });
  const victim = db.tables.payments.find((row) => row.id === "pay-b")!;
  assertEquals(victim.status, "pending");
});

Deno.test("SEC-F1/SEC-F20 reconcileFeePayment never reaches a row outside the verified tenant", async () => {
  const db = fakeDb({ payments: [victimPayment()] });
  const rows = await reconcileFeePayment(
    db as unknown as StripeFeeSettlementDb,
    TENANT_A,
    "pi_B",
    "pending",
    {
      status: "cancelled",
      livemode: true,
      metadata: { stripe_event_id: "evt" },
    },
  );
  assertEquals(rows, []);
  assertEquals(db.tables.payments[0].status, "pending");
});

Deno.test("SEC-F1/SEC-F20 reconcileFeePayment merges metadata and keeps the reserved Stripe mode", async () => {
  const db = fakeDb({ payments: [victimPayment()] });
  const rows = await reconcileFeePayment(
    db as unknown as StripeFeeSettlementDb,
    TENANT_B,
    "pi_B",
    "pending",
    {
      status: "failed",
      metadata: { stripe_event_id: "evt_failed", stripe_livemode: false },
    },
  );
  assertEquals(rows.length, 1);
  assertEquals(db.tables.payments[0].status, "failed");
  assertEquals(db.tables.payments[0].metadata, {
    stripe_livemode: true,
    checkout_session_id: "cs_b",
    stripe_event_id: "evt_failed",
  });
});
