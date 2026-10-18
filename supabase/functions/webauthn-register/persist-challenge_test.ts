import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  persistRegistrationChallenge,
  type RegistrationChallenge,
  type RegistrationChallengeClient,
} from "./persist-challenge.ts";

const CHALLENGE: RegistrationChallenge = {
  user_id: "user-1",
  challenge: "Y2hhbGxlbmdl",
  type: "registration",
  expires_at: "2030-01-01T00:00:00.000Z",
};

function fakeClient(error: { message?: string } | null = null) {
  const rows: RegistrationChallenge[] = [];
  const client: RegistrationChallengeClient = {
    from(table) {
      assertEquals(table, "webauthn_challenges");
      return {
        upsert(row) {
          rows.push(row);
          return Promise.resolve({ error });
        },
      };
    },
  };
  return { client, rows };
}

Deno.test("persists the registration challenge for the authenticated user", async () => {
  const { client, rows } = fakeClient();

  await persistRegistrationChallenge(client, CHALLENGE);

  assertEquals(rows, [CHALLENGE]);
});

Deno.test("rejects a supabase-js resolved challenge upsert error", async () => {
  const { client } = fakeClient({ message: "database unavailable" });

  await assertRejects(
    () => persistRegistrationChallenge(client, CHALLENGE),
    Error,
    "webauthn registration challenge upsert failed: database unavailable",
  );
});

Deno.test("registration handler awaits checked persistence before returning options", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const persistAt = source.indexOf(
    "await persistRegistrationChallenge(serviceClient, {",
  );
  const responseAt = source.indexOf(
    "return new Response(JSON.stringify({ options:",
  );

  assert(
    source.includes(
      'import { persistRegistrationChallenge } from "./persist-challenge.ts";',
    ),
    "handler must import the checked registration-challenge writer",
  );
  assert(
    persistAt >= 0,
    "handler must await checked registration-challenge persistence with the clean service client",
  );
  assert(
    responseAt > persistAt,
    "challenge persistence must complete before options are returned",
  );
});
