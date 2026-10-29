// INV-SEC-044: test-sms-connection accepts exactly one complete, string-typed
// provider credential set, never a half completed from the platform's keys.
//
// Run: bash scripts/test-edge-functions.sh \
//   supabase/functions/test-sms-connection/credentials_test.ts
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";
import { selectSmsCredentials } from "./credentials.ts";

const SID = "AC" + "0123456789abcdef".repeat(2);

Deno.test("INV-SEC-044: no credentials (or a non-object body) selects the platform path", () => {
  for (
    const body of [{}, null, [], "x", 5, { api_key: "", auth_token: "  " }]
  ) {
    assertEquals(selectSmsCredentials(body), { kind: "none" });
  }
});

Deno.test("INV-SEC-044: a complete Africa's Talking or Twilio set is submitted, trimmed", () => {
  assertEquals(selectSmsCredentials({ api_key: " k ", username: " u " }), {
    kind: "submitted",
    credentials: { api_key: "k", username: "u" },
  });
  assertEquals(selectSmsCredentials({ api_key: "k" }), {
    kind: "submitted",
    credentials: { api_key: "k" },
  });
  assertEquals(
    selectSmsCredentials({ account_sid: ` ${SID} `, auth_token: "t" }),
    {
      kind: "submitted",
      credentials: { account_sid: SID, auth_token: "t" },
    },
  );
});

Deno.test("INV-SEC-044: half-supplied or mistyped credentials are invalid", () => {
  for (
    const body of [
      { account_sid: "AC1" },
      { auth_token: "t" },
      { username: "u" },
      { username: "u", auth_token: "t" },
      { api_key: 1 },
      { api_key: "k", username: {} },
      { account_sid: "AC1", auth_token: false },
      { api_key: "k", account_sid: "AC1" },
      // Both providers together are not "exactly one" set.
      { api_key: "k", account_sid: SID, auth_token: "t" },
      // account_sid must be a Twilio SID, never a path-steering string.
      { account_sid: "..", auth_token: "t" },
      { account_sid: "AC1", auth_token: "t" },
      { account_sid: SID.toUpperCase(), auth_token: "t" },
      { account_sid: `${SID}/x`, auth_token: "t" },
    ]
  ) {
    assertEquals(
      selectSmsCredentials(body),
      { kind: "invalid" },
      JSON.stringify(body),
    );
  }
});

Deno.test("R-EAS-FINAL: a present null credential is invalid, only an absent field is not supplied", () => {
  for (
    const body of [
      { api_key: "k", account_sid: null },
      { api_key: null, auth_token: null },
      { api_key: "k", username: null },
      { api_key: null },
      { username: null },
    ]
  ) {
    assertEquals(
      selectSmsCredentials(body),
      { kind: "invalid" },
      JSON.stringify(body),
    );
  }
  assertEquals(selectSmsCredentials({ api_key: "k" }), {
    kind: "submitted",
    credentials: { api_key: "k" },
  });
});
