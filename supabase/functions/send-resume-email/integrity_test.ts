import {
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  requireGenuineIntent,
  ResumeEmailIntegrityError,
  runReservedResumeDelivery,
  sendResumeEmailThroughProvider,
} from "./integrity.ts";

Deno.test("send-resume-email distinguishes lookup failure from no genuine intent", async () => {
  assertEquals(requireGenuineIntent({ data: null, error: null }), null);
  await assertRejects(
    () =>
      Promise.resolve().then(() =>
        requireGenuineIntent({
          data: null,
          error: { message: "lookup failed" },
        })
      ),
    ResumeEmailIntegrityError,
    "lookup failed",
  );
});

Deno.test("send-resume-email never calls the provider unless cooldown persistence is confirmed", async () => {
  let providerCalls = 0;
  await assertRejects(
    () =>
      runReservedResumeDelivery(
        () => Promise.resolve({ data: [], error: null }),
        () => {
          providerCalls += 1;
          return Promise.resolve("sent");
        },
      ),
    ResumeEmailIntegrityError,
    "Another request reserved",
  );
  assertEquals(providerCalls, 0);
});

Deno.test("send-resume-email treats provider non-2xx as failure", async () => {
  await assertRejects(
    () =>
      sendResumeEmailThroughProvider(() =>
        Promise.resolve({
          ok: false,
          status: 429,
          json: () => Promise.resolve({ message: "rate limited" }),
        })
      ),
    ResumeEmailIntegrityError,
    "HTTP 429",
  );
});

Deno.test("send-resume-email accepts a provider 2xx only after reservation", async () => {
  const calls: string[] = [];
  const result = await runReservedResumeDelivery(
    () => {
      calls.push("reserve");
      return Promise.resolve({ data: [{ id: "intent-1" }], error: null });
    },
    () => {
      calls.push("provider");
      return sendResumeEmailThroughProvider(() =>
        Promise.resolve({
          ok: true,
          status: 202,
          json: () => Promise.resolve({ id: "email-1" }),
        })
      );
    },
  );
  assertEquals(calls, ["reserve", "provider"]);
  assertEquals(result, { id: "email-1" });
});
