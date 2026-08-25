// Locks the 2026-07-23 server-side consent decision: EXPLICIT opt-out blocks,
// absence allows (legitimate-interest default), re-grant after a revoke
// re-allows, explicit message preferences are honoured, and routine delivery
// fails closed when consent cannot be evaluated.
//
// Run: deno test --no-check supabase/functions/_shared/consent-optout_test.ts
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  computeOptedOutUserIds,
  filterOptedOutPhones,
} from "./consent-optout.ts";

Deno.test("computeOptedOutUserIds — revoked with no re-grant = opted out", () => {
  const out = computeOptedOutUserIds([
    { user_id: "u-1", revoked_at: "2026-07-01T00:00:00Z" },
  ]);
  assert(out.has("u-1"));
});

Deno.test("computeOptedOutUserIds — re-grant after revoke re-allows", () => {
  const out = computeOptedOutUserIds([
    { user_id: "u-1", revoked_at: "2026-07-01T00:00:00Z" },
    { user_id: "u-1", revoked_at: null }, // later re-grant (active row)
  ]);
  assertEquals(out.size, 0);
});

Deno.test("computeOptedOutUserIds — no rows at all = allowed", () => {
  assertEquals(computeOptedOutUserIds([]).size, 0);
});

// ---------------------------------------------------------------------------

type Table = {
  rows: unknown[];
  error?: { message: string };
  count?: number;
};

function makeSupabase(tables: Record<string, Table>) {
  return {
    from(table: string) {
      const t = tables[table] ?? { rows: [] };
      const chain = {
        select: () => chain,
        eq: () => chain,
        in: () => resolve(),
        or: () => resolve(),
      };
      function resolve() {
        return Promise.resolve(
          t.error
            ? { data: null, error: t.error, count: null }
            : { data: t.rows, error: null, count: t.count ?? t.rows.length },
        );
      }
      return chain;
    },
  };
}

Deno.test("filterOptedOutPhones — opted-out profile's phone is blocked", async () => {
  const supabase = makeSupabase({
    profiles: { rows: [{ id: "u-1", phone: "+254700000001" }] },
    data_processing_consents: {
      rows: [{ user_id: "u-1", revoked_at: "2026-07-01T00:00:00Z" }],
    },
  });
  const res = await filterOptedOutPhones(
    supabase,
    "t-1",
    ["+254700000001", "+254700000002"],
    "sms",
    "254",
  );
  assert(res.ok);
  assertEquals(res.blocked, ["+254700000001"]);
  // The unmatched phone stays allowed — cannot attribute an opt-out to it.
  assertEquals(res.allowed, ["+254700000002"]);
});

Deno.test("filterOptedOutPhones — no consent rows = everything allowed", async () => {
  const supabase = makeSupabase({
    profiles: { rows: [{ id: "u-1", phone: "+254700000001" }] },
    data_processing_consents: { rows: [] },
  });
  const res = await filterOptedOutPhones(
    supabase,
    "t-1",
    ["+254700000001"],
    "sms",
    "254",
  );
  assert(res.ok);
  assertEquals(res.blocked, []);
  assertEquals(res.allowed, ["+254700000001"]);
});

Deno.test("filterOptedOutPhones — message_opt_ins refusal blocks the channel", async () => {
  const supabase = makeSupabase({
    profiles: { rows: [{ id: "u-1", phone: "+254700000001" }] },
    data_processing_consents: { rows: [] },
    message_opt_ins: {
      rows: [{ user_id: "u-1", is_opted_in: false }],
    },
  });
  const res = await filterOptedOutPhones(
    supabase,
    "t-1",
    ["+254700000001"],
    "sms",
    "254",
  );
  assert(res.ok);
  assertEquals(res.allowed, []);
  assertEquals(res.blocked, ["+254700000001"]);
});

Deno.test("filterOptedOutPhones — missing tenant is unavailable, not an opt-out", async () => {
  const res = await filterOptedOutPhones(
    makeSupabase({}),
    undefined,
    ["+254700000001"],
    "sms",
    "254",
  );
  assertEquals(res, { ok: false, reason: "missing_tenant" });
});

Deno.test("filterOptedOutPhones — consent SELECT error is unavailable, not an opt-out", async () => {
  const supabase = makeSupabase({
    profiles: { rows: [{ id: "u-1", phone: "+254700000001" }] },
    data_processing_consents: { rows: [], error: { message: "boom" } },
  });
  const res = await filterOptedOutPhones(
    supabase,
    "t-1",
    ["+254700000001"],
    "sms",
    "254",
  );
  assertEquals(res, { ok: false, reason: "lookup_failed" });
});

Deno.test("filterOptedOutPhones — preference SELECT error is unavailable, not an opt-out", async () => {
  const supabase = makeSupabase({
    profiles: { rows: [{ id: "u-1", phone: "+254700000001" }] },
    data_processing_consents: { rows: [] },
    message_opt_ins: { rows: [], error: { message: "boom" } },
  });
  const res = await filterOptedOutPhones(
    supabase,
    "t-1",
    ["+254700000001"],
    "whatsapp",
    "254",
  );
  assertEquals(res, { ok: false, reason: "lookup_failed" });
});

Deno.test("filterOptedOutPhones — canonical identity blocks differently formatted phone", async () => {
  const supabase = makeSupabase({
    profiles: { rows: [{ id: "u-1", phone: "(0700) 000-001" }] },
    data_processing_consents: {
      rows: [{ user_id: "u-1", revoked_at: "2026-07-01T00:00:00Z" }],
    },
  });
  const res = await filterOptedOutPhones(
    supabase,
    "t-1",
    ["+254700000001"],
    "sms",
    "254",
  );
  assert(res.ok);
  assertEquals(res.allowed, []);
  assertEquals(res.blocked, ["+254700000001"]);
});

Deno.test("filterOptedOutPhones — broad digit match cannot borrow another phone's opt-out", async () => {
  const supabase = makeSupabase({
    profiles: { rows: [{ id: "u-1", phone: "+2541700000001" }] },
    data_processing_consents: {
      rows: [{ user_id: "u-1", revoked_at: "2026-07-01T00:00:00Z" }],
    },
  });
  const res = await filterOptedOutPhones(
    supabase,
    "t-1",
    ["+254700000001"],
    "sms",
    "254",
  );
  assert(res.ok);
  assertEquals(res.allowed, ["+254700000001"]);
  assertEquals(res.blocked, []);
});

Deno.test("filterOptedOutPhones — truncated profile identity lookup is unavailable", async () => {
  const supabase = makeSupabase({
    profiles: {
      rows: [{ id: "u-1", phone: "+254700000001" }],
      count: 2,
    },
  });
  const res = await filterOptedOutPhones(
    supabase,
    "t-1",
    ["+254700000001"],
    "sms",
    "254",
  );
  assertEquals(res, { ok: false, reason: "lookup_failed" });
});
