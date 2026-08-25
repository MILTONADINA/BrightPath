// Regression + preservation tests for F1235: a client-supplied WhatsApp
// phone_number_id must never be persisted as this tenant's inbound-routing key
// unless the id is unclaimed by any other tenant AND the submitted access token
// provably owns it at Meta.
//
// Pre-fix, store-integration-credentials wrote the field straight through:
//     result = await supabase.from("whatsapp_settings").upsert({
//       tenant_id: profile.tenant_id, ..., phone_number_id: phoneNumberId,
//       is_active: isActive, ...
//     }, { onConflict: "tenant_id" });
// with no ownership check and no uniqueness on phone_number_id, so a tenant-B
// admin could point tenant A's inbound WhatsApp traffic at tenant B (or create
// a duplicate active claim and 503-trap it).
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/store-integration-credentials/whatsapp-claim_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import {
  assertWhatsAppPhoneNumberClaim,
  checkPhoneNumberIdClaim,
  fetchAllLegacyWhatsAppClaims,
  LEGACY_WHATSAPP_CLAIM_PAGE_SIZE,
  verifyMetaPhoneNumberOwnership,
} from "./whatsapp-claim.ts";

// Distinctly tagged fixtures: a wrong-source value cannot coincidentally pass.
const ATTACKER_TENANT = "tenant-B-attacker-F1235";
const VICTIM_TENANT = "tenant-A-victim-F1235";
const VICTIM_PHONE_ID = "109876543210987";
const OTHER_PHONE_ID = "555000111222333";
const ATTACKER_TOKEN = "EAA-attacker-token-F1235";

type DbScenario = {
  whatsappRows?: { tenant_id: string }[];
  whatsappHttpStatus?: number;
  tenants?: { id: string; settings: unknown }[];
  tenantsHttpStatus?: number;
};

const realFetch = globalThis.fetch;
let dbUrls: string[] = [];

function installDbStub(s: DbScenario) {
  dbUrls = [];
  globalThis.fetch = ((input: Request | URL | string) => {
    const url = typeof input === "string"
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;
    dbUrls.push(url);
    const rows = (body: unknown, status = 200) =>
      Promise.resolve(
        new Response(JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json" },
        }),
      );
    if (url.includes("/rest/v1/whatsapp_settings")) {
      return rows(s.whatsappRows ?? [], s.whatsappHttpStatus ?? 200);
    }
    if (url.includes("/rest/v1/tenants")) {
      return rows(s.tenants ?? [], s.tenantsHttpStatus ?? 200);
    }
    return rows({});
  }) as typeof fetch;
}

function restoreFetch() {
  globalThis.fetch = realFetch;
}

function client() {
  return createClient("https://stub.supabase.co", "service-stub-key");
}

/** Meta Graph stub. `owns` lists the phone-number ids this token may read. */
function metaStub(
  opts: { owns?: string[]; status?: number; throwNetwork?: boolean } = {},
): { impl: typeof fetch; calls: { url: string; auth: string | null }[] } {
  const calls: { url: string; auth: string | null }[] = [];
  const impl = ((input: Request | URL | string, init?: RequestInit) => {
    const url = String(input);
    const auth = (init?.headers as Record<string, string> | undefined)
      ?.Authorization ?? null;
    calls.push({ url, auth });
    if (opts.throwNetwork) return Promise.reject(new Error("network down"));
    if (opts.status && opts.status !== 200) {
      return Promise.resolve(new Response("{}", { status: opts.status }));
    }
    const id = (opts.owns ?? []).find((candidate) => url.includes(candidate));
    if (!id) {
      return Promise.resolve(
        new Response(JSON.stringify({ error: { message: "no access" } }), {
          status: 404,
        }),
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({ id }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }) as typeof fetch;
  return { impl, calls };
}

async function claim(
  db: DbScenario,
  meta: ReturnType<typeof metaStub>,
  args: { tenantId: string; phoneNumberId: string; accessToken?: string },
) {
  installDbStub(db);
  try {
    return await assertWhatsAppPhoneNumberClaim(
      client(),
      {
        tenantId: args.tenantId,
        phoneNumberId: args.phoneNumberId,
        accessToken: args.accessToken ?? ATTACKER_TOKEN,
      },
      meta.impl,
    );
  } finally {
    restoreFetch();
  }
}

// ---------------------------------------------------------------------------
// REGRESSION — the hijack paths
// ---------------------------------------------------------------------------

Deno.test("REGRESSION F1235: tenant B cannot claim a phone_number_id owned by tenant A", async () => {
  const meta = metaStub({ owns: [VICTIM_PHONE_ID] }); // even a valid token loses
  const res = await claim(
    { whatsappRows: [{ tenant_id: VICTIM_TENANT }] },
    meta,
    { tenantId: ATTACKER_TENANT, phoneNumberId: VICTIM_PHONE_ID },
  );
  assertFalse(res.ok, "the cross-tenant WhatsApp claim was accepted");
  assertEquals((res as { status: number }).status, 409);
  // Non-vacuous: the guard really did look the id up in the routing table.
  assert(dbUrls.length > 0, "no lookup happened — stub is broken");
  const lookup = dbUrls.find((u) => u.includes("/whatsapp_settings"));
  assert(lookup, "whatsapp_settings was never consulted");
  assert(
    lookup.includes(`phone_number_id=eq.${VICTIM_PHONE_ID}`),
    `lookup was not keyed by the submitted id: ${lookup}`,
  );
});

Deno.test("REGRESSION F1235: a legacy JSON claim by another tenant also blocks", async () => {
  const meta = metaStub({ owns: [VICTIM_PHONE_ID] });
  const res = await claim(
    {
      whatsappRows: [],
      tenants: [
        {
          id: VICTIM_TENANT,
          settings: { whatsapp: { phone_number_id: VICTIM_PHONE_ID } },
        },
      ],
    },
    meta,
    { tenantId: ATTACKER_TENANT, phoneNumberId: VICTIM_PHONE_ID },
  );
  assertFalse(res.ok, "the legacy-fallback victim was left unprotected");
  assertEquals((res as { status: number }).status, 409);
});

Deno.test("REGRESSION F1235: an unclaimed id the token does not own is rejected", async () => {
  // Nobody has claimed it yet, so uniqueness alone cannot see the squat.
  const meta = metaStub({ owns: [OTHER_PHONE_ID] });
  const res = await claim({ whatsappRows: [], tenants: [] }, meta, {
    tenantId: ATTACKER_TENANT,
    phoneNumberId: VICTIM_PHONE_ID,
  });
  assertFalse(res.ok, "an unverified routing key was accepted");
  assertEquals((res as { status: number }).status, 403);
  assertEquals(meta.calls.length, 1);
  assert(
    meta.calls[0].url.includes(VICTIM_PHONE_ID),
    "Meta was asked about the wrong id",
  );
  assertEquals(meta.calls[0].auth, `Bearer ${ATTACKER_TOKEN}`);
});

Deno.test("REGRESSION F1235: a Meta response for a DIFFERENT id is rejected", async () => {
  const meta = {
    calls: [],
    impl: (() =>
      Promise.resolve(
        new Response(JSON.stringify({ id: OTHER_PHONE_ID }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )) as unknown as typeof fetch,
  } as ReturnType<typeof metaStub>;
  const res = await claim({ whatsappRows: [], tenants: [] }, meta, {
    tenantId: ATTACKER_TENANT,
    phoneNumberId: VICTIM_PHONE_ID,
  });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 403);
});

Deno.test("REGRESSION F1235: an empty phone_number_id is rejected, not stored", async () => {
  const meta = metaStub({ owns: [VICTIM_PHONE_ID] });
  const res = await claim({}, meta, {
    tenantId: ATTACKER_TENANT,
    phoneNumberId: "",
  });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 400);
});

// ---------------------------------------------------------------------------
// PRESERVATION — the legitimate WhatsApp setup still works
// ---------------------------------------------------------------------------

Deno.test("PRESERVATION: a tenant claiming a number its token owns succeeds", async () => {
  const meta = metaStub({ owns: [VICTIM_PHONE_ID] });
  const res = await claim({ whatsappRows: [], tenants: [] }, meta, {
    tenantId: VICTIM_TENANT,
    phoneNumberId: VICTIM_PHONE_ID,
    accessToken: "EAA-victim-own-token",
  });
  assert(res.ok, `legitimate first claim was blocked: ${JSON.stringify(res)}`);
  assertEquals(meta.calls[0].auth, "Bearer EAA-victim-own-token");
});

Deno.test("PRESERVATION: the SAME tenant may update its own existing claim", async () => {
  const meta = metaStub({ owns: [VICTIM_PHONE_ID] });
  const res = await claim(
    {
      whatsappRows: [{ tenant_id: VICTIM_TENANT }],
      tenants: [
        {
          id: VICTIM_TENANT,
          settings: { whatsapp: { phone_number_id: VICTIM_PHONE_ID } },
        },
      ],
    },
    meta,
    { tenantId: VICTIM_TENANT, phoneNumberId: VICTIM_PHONE_ID },
  );
  assert(
    res.ok,
    `a tenant re-saving its own number was blocked: ${JSON.stringify(res)}`,
  );
});

Deno.test("PRESERVATION: another tenant holding a DIFFERENT number is irrelevant", async () => {
  const meta = metaStub({ owns: [VICTIM_PHONE_ID] });
  const res = await claim(
    {
      whatsappRows: [],
      tenants: [
        {
          id: ATTACKER_TENANT,
          settings: { whatsapp: { phone_number_id: OTHER_PHONE_ID } },
        },
      ],
    },
    meta,
    { tenantId: VICTIM_TENANT, phoneNumberId: VICTIM_PHONE_ID },
  );
  assert(res.ok, "an unrelated tenant's number must not block this claim");
});

// ---------------------------------------------------------------------------
// Outages fail closed and stay distinguishable from a rejection
// ---------------------------------------------------------------------------

Deno.test("a whatsapp_settings lookup outage is 503, never 'unclaimed'", async () => {
  const meta = metaStub({ owns: [VICTIM_PHONE_ID] });
  const res = await claim({ whatsappHttpStatus: 503 }, meta, {
    tenantId: ATTACKER_TENANT,
    phoneNumberId: VICTIM_PHONE_ID,
  });
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 503);
});

Deno.test("a tenants (legacy claim) lookup outage is 503", async () => {
  const meta = metaStub({ owns: [VICTIM_PHONE_ID] });
  const res = await claim(
    { whatsappRows: [], tenantsHttpStatus: 503 },
    meta,
    { tenantId: ATTACKER_TENANT, phoneNumberId: VICTIM_PHONE_ID },
  );
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 503);
});

Deno.test("a Meta outage is a retryable 503 and writes nothing", async () => {
  for (
    const meta of [metaStub({ throwNetwork: true }), metaStub({ status: 500 })]
  ) {
    const res = await claim({ whatsappRows: [], tenants: [] }, meta, {
      tenantId: VICTIM_TENANT,
      phoneNumberId: VICTIM_PHONE_ID,
    });
    assertFalse(res.ok);
    assertEquals((res as { status: number }).status, 503);
  }
});

Deno.test("a missing access token cannot verify ownership", async () => {
  const res = await verifyMetaPhoneNumberOwnership(
    { phoneNumberId: VICTIM_PHONE_ID, accessToken: "" },
    metaStub({ owns: [VICTIM_PHONE_ID] }).impl,
  );
  assertFalse(res.ok);
  assertEquals((res as { status: number }).status, 400);
});

Deno.test("checkPhoneNumberIdClaim compares legacy JSON on digits only", async () => {
  installDbStub({
    whatsappRows: [],
    tenants: [
      {
        id: VICTIM_TENANT,
        settings: { whatsapp: { phone_number_id: `+${VICTIM_PHONE_ID}` } },
      },
    ],
  });
  try {
    const res = await checkPhoneNumberIdClaim(client(), {
      tenantId: ATTACKER_TENANT,
      phoneNumberId: VICTIM_PHONE_ID,
    });
    assertFalse(res.ok, "formatting variants must still match the victim");
    assertEquals((res as { status: number }).status, 409);
  } finally {
    restoreFetch();
  }
});

Deno.test("legacy WhatsApp claims are exhaustively paged past PostgREST max_rows", async () => {
  const ranges: Array<[number, number]> = [];
  const first = Array.from(
    { length: LEGACY_WHATSAPP_CLAIM_PAGE_SIZE },
    (_, index) => ({ id: `tenant-${index}`, settings: {} }),
  );
  const victim = {
    id: VICTIM_TENANT,
    settings: { whatsapp: { phone_number_id: VICTIM_PHONE_ID } },
  };

  const rows = await fetchAllLegacyWhatsAppClaims((from, to) => {
    ranges.push([from, to]);
    return { data: from === 0 ? first : [victim], error: null };
  });

  assertEquals(rows.at(-1), victim);
  assertEquals(ranges, [
    [0, LEGACY_WHATSAPP_CLAIM_PAGE_SIZE - 1],
    [
      LEGACY_WHATSAPP_CLAIM_PAGE_SIZE,
      LEGACY_WHATSAPP_CLAIM_PAGE_SIZE * 2 - 1,
    ],
  ]);
});

// ---------------------------------------------------------------------------
// WIRING — the gate runs BEFORE the routing key is persisted
// ---------------------------------------------------------------------------

Deno.test("WIRING: store-integration-credentials gates the whatsapp upsert", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const guardAt = src.indexOf("assertWhatsAppPhoneNumberClaim(supabase");
  const upsertAt = src.indexOf('from("whatsapp_settings").upsert');
  assert(guardAt > 0, "the claim guard is not wired into the store path");
  assert(upsertAt > 0, "the whatsapp upsert disappeared — test is stale");
  assert(
    guardAt < upsertAt,
    "the claim guard must run BEFORE the whatsapp_settings upsert",
  );
  assert(
    /if\s*\(!claim\.ok\)\s*\{[\s\S]{0,400}?status:\s*claim\.status/.test(src),
    "a failed claim must short-circuit with its own status",
  );
});
