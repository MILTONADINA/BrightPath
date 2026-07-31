import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const connectSource = await Deno.readTextFile(
  new URL("./index.ts", import.meta.url),
);
const syncSource = await Deno.readTextFile(
  new URL("../sync-bank-account/index.ts", import.meta.url),
);

Deno.test("unfinished bank connection fails closed without creating a simulated account", () => {
  assert(
    connectSource.includes('bankIntegrationUnavailable("connection")'),
    "both missing and present provider credentials must reach an explicit 501",
  );
  assertEquals(
    /\.from\(["']bank_accounts["']\)\s*\.insert\(/s.test(connectSource),
    false,
    "an unsupported connector must never persist a fake active bank account",
  );
});

Deno.test("unfinished bank sync fails closed without recording provider success", () => {
  assert(
    syncSource.includes('bankIntegrationUnavailable("sync")'),
    "an authenticated account lookup must end in an explicit 501 until a provider is implemented",
  );
  assertEquals(
    /\.from\(["']bank_accounts["']\)\s*\.update\(/s.test(syncSource),
    false,
    "an unsupported connector must not stamp simulated or successful sync state",
  );
});
