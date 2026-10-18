import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import type {
  Handler,
  ServeInit,
} from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createReleaseContainedServe,
  EDGE_RELEASE_AUTHORITY_UNAVAILABLE,
  type EdgeHandler,
  isLoopbackSupabaseUrl,
  releaseContainedHandler,
} from "./release-contained-serve.ts";

const REQUEST = new Request("https://edge.example/functions/v1/anything", {
  method: "OPTIONS",
  headers: { Origin: "https://portal.example" },
});

async function invokeThroughServe(
  candidate: string | undefined,
): Promise<{ response: Response; delegateCalls: number }> {
  let captured: Handler | undefined;
  let delegateCalls = 0;
  const rawServe = (
    handler: Handler,
    _options?: ServeInit,
  ): Promise<void> => {
    captured = handler;
    return Promise.resolve();
  };
  const containedServe = createReleaseContainedServe(rawServe, () => candidate);
  const delegate: EdgeHandler = () => {
    delegateCalls += 1;
    return new Response("delegate", {
      status: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  };

  await containedServe(delegate);
  assert(captured, "the production serve factory must register a handler");
  const response = await captured(REQUEST, {} as Deno.ConnInfo);
  return { response, delegateCalls };
}

Deno.test("missing, hosted, malformed, and deceptive SUPABASE_URL values deny before the delegate", async () => {
  for (
    const candidate of [
      undefined,
      "",
      " ",
      "not a URL",
      "https://brightpath.supabase.co",
      "http://localhost.evil.example:54321",
      "http://user@localhost:54321",
      "file://localhost/tmp/supabase",
      "http://0.0.0.0:54321",
    ]
  ) {
    const { response, delegateCalls } = await invokeThroughServe(candidate);
    assertEquals(delegateCalls, 0, `delegate ran for ${String(candidate)}`);
    assertEquals(response.status, 503);
    assertEquals(response.headers.get("access-control-allow-origin"), null);
    assertEquals(response.headers.get("cache-control"), "no-store");
    assertEquals(
      (await response.json()).code,
      EDGE_RELEASE_AUTHORITY_UNAVAILABLE,
    );
  }
});

Deno.test("literal loopback Supabase URLs allow the local delegate", async () => {
  for (
    const candidate of [
      "http://127.0.0.1:54321",
      "http://127.9.8.7:54321/",
      "http://localhost:54321",
      "https://[::1]:54321",
    ]
  ) {
    const { response, delegateCalls } = await invokeThroughServe(candidate);
    assertEquals(delegateCalls, 1, `delegate did not run for ${candidate}`);
    assertEquals(response.status, 200);
    assertEquals(await response.text(), "delegate");
  }
});

Deno.test("an unreadable environment fails closed", async () => {
  let delegateCalls = 0;
  const handler = releaseContainedHandler(
    () => {
      delegateCalls += 1;
      return new Response("delegate");
    },
    () => {
      throw new Error("environment denied");
    },
  );

  const response = await handler(REQUEST, undefined);
  assertEquals(delegateCalls, 0);
  assertEquals(response.status, 503);
});

Deno.test("release containment re-evaluates authority on every request", async () => {
  let candidate = "http://127.0.0.1:54321";
  let delegateCalls = 0;
  const handler = releaseContainedHandler(
    () => {
      delegateCalls += 1;
      return new Response("delegate");
    },
    () => candidate,
  );

  assertEquals((await handler(REQUEST, undefined)).status, 200);
  candidate = "https://brightpath.supabase.co";
  const denied = await handler(REQUEST, undefined);

  assertEquals(denied.status, 503);
  assertEquals(delegateCalls, 1);
});

Deno.test("loopback classification rejects non-local authority tricks", () => {
  assert(isLoopbackSupabaseUrl("http://2130706433:54321"));
  assert(!isLoopbackSupabaseUrl("http://127.0.0.1.example:54321"));
  assert(!isLoopbackSupabaseUrl("http://127.0.0.1@evil.example:54321"));
});
