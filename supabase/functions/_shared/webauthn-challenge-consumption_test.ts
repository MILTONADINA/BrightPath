import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  ChallengeConsumptionError,
  consumeChallengeBeforeCommit,
} from "./webauthn-challenge-consumption.ts";

Deno.test("WebAuthn storage failure cannot commit a credential effect", async () => {
  let commits = 0;
  await assertRejects(
    () =>
      consumeChallengeBeforeCommit(
        () =>
          Promise.resolve({
            data: null,
            error: { message: "delete unavailable" },
          }),
        () => {
          commits += 1;
          return Promise.resolve("committed");
        },
      ),
    ChallengeConsumptionError,
    "delete unavailable",
  );
  assertEquals(commits, 0);
});

Deno.test("a concurrent WebAuthn challenge winner is single-use", async () => {
  let commits = 0;
  await assertRejects(
    () =>
      consumeChallengeBeforeCommit(
        () => Promise.resolve({ data: [], error: null }),
        () => {
          commits += 1;
          return Promise.resolve("committed");
        },
      ),
    ChallengeConsumptionError,
    "already consumed",
  );
  assertEquals(commits, 0);
});

Deno.test("WebAuthn credential effect runs only after confirmed consumption", async () => {
  const calls: string[] = [];
  const value = await consumeChallengeBeforeCommit(
    () => {
      calls.push("consume");
      return Promise.resolve({
        data: [{ user_id: "user-1" }],
        error: null,
      });
    },
    () => {
      calls.push("commit");
      return Promise.resolve("committed");
    },
  );
  assertEquals(calls, ["consume", "commit"]);
  assertEquals(value, "committed");
});
