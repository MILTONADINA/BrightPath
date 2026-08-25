// INV-TIME-001 — the WhatsApp metering PERIOD is tenant-scoped, so it MUST come
// from the tenant's IANA timezone.
//
// THE BUG: `usagePeriodBounds` was
//
//     start: new Date(now.getFullYear(), now.getMonth(), 1)
//     end:   new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
//
// i.e. the Deno edge runtime's (UTC) month, passed straight to
// `increment_usage_counter(p_period_start, p_period_end, …)`. `period_start` is
// also that RPC's ON CONFLICT arbiter (applied-ddl.sql:14922, :14970), so the
// wrong instant does not merely mislabel a row — it increments a different row.
// Messages sent at 01:00 EAT on 1 Sep for a Nairobi school were metered into
// AUGUST: a school that had exhausted its August quota stayed blocked for the
// first three hours of September, and September was under-reported by exactly
// that volume.
//
// Run:
//   deno test --no-lock --no-check --allow-all \
//     supabase/functions/send-whatsapp/usage-period-timezone_test.ts
import {
  assert,
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  meterAcceptedWhatsAppSends,
  usagePeriodBounds,
} from "./usage-metering.ts";

const NAIROBI = "Africa/Nairobi"; // UTC+3, no DST
const LAGOS = "Africa/Lagos"; // UTC+1
const CASABLANCA = "Africa/Casablanca"; // has a DST-style shift
const KATHMANDU = "Asia/Kathmandu"; // UTC+05:45

/** Read an instant back through the zone that produced it. */
function inZone(at: Date, timeZone: string): string {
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

Deno.test("INV-TIME-001: 01:00 EAT on 1 Sep meters into SEPTEMBER, not August", () => {
  // 2026-08-31T22:00Z == 2026-09-01T01:00 in Nairobi. The host month is August.
  const instant = new Date("2026-08-31T22:00:00Z");
  assertEquals(instant.getUTCMonth(), 7, "sanity: UTC still says August");

  const { start, end } = usagePeriodBounds(instant, NAIROBI);

  assertEquals(inZone(start, NAIROBI), "2026-09-01, 00:00");
  assertEquals(inZone(end, NAIROBI), "2026-10-01, 00:00");
  // The instant actually written to usage_counters.period_start: local midnight
  // in Nairobi is 21:00Z on the previous day.
  assertEquals(start.toISOString(), "2026-08-31T21:00:00.000Z");
});

Deno.test("INV-TIME-001: the last hours of a tenant's month stay in that month", () => {
  // 2026-09-30T22:30Z == 2026-10-01T01:30 UTC+3 but is still 23:30 on 30 Sep in
  // Lagos (UTC+1) — two tenants, one instant, two correct answers.
  const instant = new Date("2026-09-30T22:30:00Z");

  assertEquals(
    inZone(usagePeriodBounds(instant, LAGOS).start, LAGOS),
    "2026-09-01, 00:00",
  );
  assertEquals(
    inZone(usagePeriodBounds(instant, NAIROBI).start, NAIROBI),
    "2026-10-01, 00:00",
  );
});

Deno.test("month length and DST are resolved by the zone, not assumed", () => {
  assertEquals(
    inZone(
      usagePeriodBounds(new Date("2026-02-14T09:30:00Z"), NAIROBI).end,
      NAIROBI,
    ),
    "2026-03-01, 00:00",
    "2026-02 has 28 days",
  );
  // Casablanca shifts its offset during the year; both bounds must still read
  // back as local month edges rather than drifting by an hour.
  const casa = usagePeriodBounds(new Date("2026-06-15T12:00:00Z"), CASABLANCA);
  assertEquals(inZone(casa.start, CASABLANCA), "2026-06-01, 00:00");
  assertEquals(inZone(casa.end, CASABLANCA), "2026-07-01, 00:00");
  const kathmandu = usagePeriodBounds(
    new Date("2026-06-15T12:00:00Z"),
    KATHMANDU,
  );
  assertEquals(inZone(kathmandu.start, KATHMANDU), "2026-06-01, 00:00");
  assertEquals(inZone(kathmandu.end, KATHMANDU), "2026-07-01, 00:00");
});

Deno.test("INV-TIME-006: the final subsecond is inside and the exact boundary is outside", () => {
  const bounds = usagePeriodBounds(
    new Date("2026-09-15T00:00:00Z"),
    NAIROBI,
  );
  const finalMicrosecondApproximation = bounds.end.getTime() - 0.001;
  assert(finalMicrosecondApproximation >= bounds.start.getTime());
  assert(bounds.end.getTime() > finalMicrosecondApproximation);
  assertEquals(
    usagePeriodBounds(bounds.end, NAIROBI).start.toISOString(),
    bounds.end.toISOString(),
  );
});

Deno.test("FAIL CLOSED: no zone means no period — never a plausible default", () => {
  assertThrows(() => usagePeriodBounds(new Date(), ""));
  assertThrows(() =>
    usagePeriodBounds(new Date(), undefined as unknown as string)
  );
  assertThrows(() => usagePeriodBounds(new Date(), "Not/AZone"));
});

// ── the meter itself resolves the tenant's zone and fails closed ─────────────

function meterClient(
  tenant: { data?: { timezone?: unknown } | null; error?: unknown },
) {
  const calls: Array<Record<string, unknown>> = [];
  const tenantFilters: Array<[string, unknown]> = [];
  return {
    calls,
    tenantFilters,
    client: {
      rpc(_fn: string, args: Record<string, unknown>) {
        calls.push(args);
        return Promise.resolve({ error: null });
      },
      from(_table: string) {
        const chain = {
          select: () => chain,
          eq: (column: string, value: unknown) => {
            tenantFilters.push([column, value]);
            return chain;
          },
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

Deno.test("the meter writes the TENANT's month into increment_usage_counter", async () => {
  const stub = meterClient({ data: { timezone: NAIROBI } });

  const result = await meterAcceptedWhatsAppSends(
    stub.client,
    "tenant-1",
    2,
    new Date("2026-08-31T22:00:00Z"), // 1 Sep, 01:00 in Nairobi
  );

  assertEquals(result.billed, 2);
  assertEquals(stub.calls.length, 1);
  assertEquals(stub.calls[0].p_period_start, "2026-08-31T21:00:00.000Z");
  assertEquals(stub.calls[0].p_period_end, "2026-09-30T21:00:00.000Z");
  assertEquals(stub.tenantFilters, [["id", "tenant-1"]]);
});

Deno.test("FAIL CLOSED: an unreadable tenant zone meters NOTHING and says so", async () => {
  for (
    const tenant of [
      { data: null, error: { message: "tenants timed out" } },
      { data: null, error: null }, // no row
      { data: { timezone: null }, error: null },
      { data: { timezone: "Not/AZone" }, error: null },
    ]
  ) {
    const stub = meterClient(tenant);
    const result = await meterAcceptedWhatsAppSends(stub.client, "tenant-1", 4);

    assertEquals(
      result.billed,
      0,
      "nothing may be billed into a guessed month",
    );
    assert(result.error, "the caller must be told, so the send stays in doubt");
    assertEquals(
      stub.calls.length,
      0,
      "the counter must not be touched at all",
    );
  }
});
