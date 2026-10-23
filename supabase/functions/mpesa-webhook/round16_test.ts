// Round-16 review follow-ups for the M-Pesa webhook (INV-SEC-036).
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { handleMpesaWebhook } from "./index.ts";
import { nonEmptyTenantId } from "../_shared/mpesa-local-binding.ts";

const SECRET = "s3cret-value-0123456789-abcdefghij";
const VARS: Record<string, string> = {
  MPESA_WEBHOOK_SECRET: SECRET,
  MPESA_CALLBACK_ALLOWED_CIDRS: "196.201.214.200",
};
const readEnv = (name: string) => VARS[name];

Deno.test("no presented secret is refused (403) before the comparator is ever called", async () => {
  let comparatorCalls = 0;
  for (
    const url of [
      "https://x.test/mpesa-webhook",
      "https://x.test/mpesa-webhook?s=&secret=",
      "https://x.test/mpesa-webhook/",
    ]
  ) {
    const res = await handleMpesaWebhook(
      new Request(url, {
        method: "POST",
        headers: { "x-forwarded-for": "196.201.214.200" },
        body: "{}",
      }),
      readEnv,
      {
        secretEquals: () => {
          comparatorCalls += 1;
          return true;
        },
      },
    );
    assertEquals(res.status, 403, url);
  }
  assertEquals(comparatorCalls, 0, "comparator must not see a missing secret");
});

Deno.test("nonEmptyTenantId: only a non-empty string is a tenant", () => {
  assertEquals(nonEmptyTenantId("tenant-a"), "tenant-a");
  for (const value of ["", null, undefined, 0, {}, false]) {
    assertEquals(nonEmptyTenantId(value), null);
  }
});

Deno.test("handler source: reservation tenants are normalised with nonEmptyTenantId, never `?? null`", async () => {
  const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assert(
    !/tenant_id \?\? null/.test(source),
    "row.tenant_id ?? null keeps an empty-string tenant",
  );
  assert(source.includes("nonEmptyTenantId(row.tenant_id)"), "helper in use");
});
