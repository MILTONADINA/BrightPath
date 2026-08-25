// Billing regression: send-whatsapp metered `p_increment: recipients.length`,
// i.e. every recipient ATTEMPTED. A school was therefore charged for sends Meta
// rejected, for sends that threw at the network layer, and for recipients that
// were skipped before dispatch — up to a full batch billed for zero delivered
// messages. The meter must count messages Meta ACCEPTED.
//
// Run: deno test --no-lock --no-check --allow-all supabase/functions/send-whatsapp/usage-metering_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  meterAcceptedWhatsAppSends,
  usagePeriodBounds,
  whatsAppSendAccepted,
} from "./usage-metering.ts";

// ── acceptance predicate: how Meta reports per-recipient success ──────────────

Deno.test("accepted = 2xx response carrying a WAMID in messages[0].id", () => {
  assert(
    whatsAppSendAccepted({ ok: true }, {
      messaging_product: "whatsapp",
      contacts: [{ input: "254712345678", wa_id: "254712345678" }],
      messages: [{ id: "wamid.HBgMMjU0NzEy" }],
    }),
  );
});

Deno.test("rejected = Meta error body (no messages[]) is NOT billable", () => {
  assertFalse(
    whatsAppSendAccepted({ ok: false }, {
      error: { message: "(#131026) Message undeliverable" },
    }),
  );
});

Deno.test("a 2xx with no WAMID is NOT billable", () => {
  assertFalse(whatsAppSendAccepted({ ok: true }, { messages: [] }));
  assertFalse(whatsAppSendAccepted({ ok: true }, { messages: [{}] }));
  assertFalse(whatsAppSendAccepted({ ok: true }, { messages: [{ id: "" }] }));
  assertFalse(whatsAppSendAccepted({ ok: true }, {}));
  assertFalse(whatsAppSendAccepted({ ok: true }, null));
});

Deno.test("a non-2xx status is never an acceptance, whatever the body says", () => {
  // Meta returns 4xx for rejections; a stale/echoed WAMID must not bill.
  assertFalse(
    whatsAppSendAccepted({ ok: false }, {
      messages: [{ id: "wamid.HBgMMjU0NzEy" }],
    }),
  );
  assertFalse(whatsAppSendAccepted(null, { messages: [{ id: "wamid.x" }] }));
});

// ── the meter itself ─────────────────────────────────────────────────────────

// The metering PERIOD is a property of the tenant, so the meter reads
// `tenants.timezone` before it writes the counter (INV-TIME-001). The fake
// models that read the way PostgREST answers it: resolved `{ data, error }`,
// never thrown.
const TENANT_ZONE = "Africa/Nairobi";

function fakeRpc(
  error: unknown = null,
  tenant: { data?: { timezone?: unknown } | null; error?: unknown } = {
    data: { timezone: TENANT_ZONE },
    error: null,
  },
) {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  return {
    calls,
    client: {
      rpc(fn: string, args: Record<string, unknown>) {
        calls.push({ fn, args });
        // supabase-js RESOLVES with { error }; it never throws.
        return Promise.resolve({ error });
      },
      from(_table: string) {
        const chain = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: () =>
            Promise.resolve({
              data: tenant.data ?? null,
              error: tenant.error ?? null,
            }),
        };
        return chain;
      },
    },
  };
}

Deno.test("bills the accepted count, not the attempted-recipient count", async () => {
  const rpc = fakeRpc();

  // 5 recipients attempted, only 2 accepted by Meta.
  const result = await meterAcceptedWhatsAppSends(
    rpc.client,
    "tenant-1",
    2,
    new Date(2026, 7, 20, 12, 0, 0),
  );

  assertEquals(result.billed, 2);
  assertEquals(rpc.calls.length, 1);
  assertEquals(rpc.calls[0].fn, "increment_usage_counter");
  assertEquals(rpc.calls[0].args.p_increment, 2);
  assertEquals(rpc.calls[0].args.p_tenant_id, "tenant-1");
  assertEquals(rpc.calls[0].args.p_counter_key, "whatsapp_messages");
});

Deno.test("bills nothing — and issues no RPC — when Meta accepted none", async () => {
  const rpc = fakeRpc();

  const result = await meterAcceptedWhatsAppSends(rpc.client, "tenant-1", 0);

  assertEquals(result.billed, 0);
  assertEquals(result.error, null);
  assertEquals(
    rpc.calls.length,
    0,
    "a whole batch of failed sends must not touch the tenant's counter",
  );
});

Deno.test("a negative or non-finite count can never bill", async () => {
  const rpc = fakeRpc();

  assertEquals(
    (await meterAcceptedWhatsAppSends(rpc.client, "t", -3)).billed,
    0,
  );
  assertEquals(
    (await meterAcceptedWhatsAppSends(rpc.client, "t", Number.NaN)).billed,
    0,
  );
  assertEquals(rpc.calls.length, 0);
});

Deno.test("an RPC that resolves with { error } metered nothing and says so", async () => {
  const rpc = fakeRpc({ message: "counter row locked" });

  const result = await meterAcceptedWhatsAppSends(rpc.client, "tenant-1", 3);

  assertEquals(result.billed, 0, "a failed RPC did not record usage");
  assert(result.error, "the { error } shape must be surfaced, not swallowed");
});

// INV-TIME-001. This assertion used to read the HOST's calendar month
// (`usagePeriodBounds(now)` with no zone, asserted through local getters) —
// i.e. it asserted the defect. The period is tenant-scoped, so it is now stated
// in the tenant's zone; `formatInZone` reads the bounds back the same way,
// through the zone that produced them, instead of through the runtime's.
function formatInZone(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(at);
}

Deno.test("meters over the calendar month containing the send, in the TENANT's zone", () => {
  const { start, end } = usagePeriodBounds(
    new Date("2026-02-14T09:30:00Z"),
    TENANT_ZONE,
  );

  assertEquals(formatInZone(start, TENANT_ZONE), "2026-02-01, 00:00");
  assertEquals(
    formatInZone(end, TENANT_ZONE),
    "2026-03-01, 00:00",
    "the period end is the exclusive next-month boundary",
  );
});
