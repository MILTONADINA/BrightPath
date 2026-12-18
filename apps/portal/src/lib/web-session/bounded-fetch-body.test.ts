/**
 * The bound on a BFF session request covers the response BODY, not only the wait for headers (review finding on the
 * session-hardening pull request). A server or proxy that sends headers and then stalls mid-body must end as a lost
 * response within the bound, with the request aborted; otherwise a stalled sign-in would hold the terminal 401
 * handler (`webSessionSignInSettled`) open for ever with the timer already cleared.
 */
import { describe, expect, it } from "vitest";
import { BffSessionTimeoutError, boundedFetch } from "./bounded-fetch";
import type { FetchLike } from "./bff-session-http";

const BOUND_MS = 40;

/** Headers arrive at once; the body delivers part of its JSON and then never closes. */
function stalledBody(signals: Array<AbortSignal | null | undefined>): FetchLike {
  return async (_input, init) => {
    signals.push(init.signal);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"success":true,"data":{"principal":'));
        init.signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
      },
    });
    return new Response(stream, { status: 200, headers: { "content-type": "application/json" } });
  };
}

describe("boundedFetch bounds the response body as well as the headers", () => {
  it("a body that stalls after the headers ends as a timeout within the bound, and the request is aborted", async () => {
    const signals: Array<AbortSignal | null | undefined> = [];
    const fetcher = boundedFetch(stalledBody(signals), () => BOUND_MS);
    const started = Date.now();
    await expect(fetcher("/api/v1/auth/web-session/login", { method: "POST" })).rejects.toBeInstanceOf(
      BffSessionTimeoutError,
    );
    expect(Date.now() - started).toBeLessThan(BOUND_MS * 25);
    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(true);
  });

  it("a complete answer is handed on whole: status, headers and a body the caller can still read", async () => {
    const answer: FetchLike = async () =>
      new Response(JSON.stringify({ success: true, data: { n: 7 } }), {
        status: 201,
        statusText: "Created",
        headers: { "content-type": "application/json", "x-request-id": "r-1" },
      });
    const response = await boundedFetch(answer, () => BOUND_MS)("/x", { method: "POST" });
    expect(response.status).toBe(201);
    expect(response.headers.get("x-request-id")).toBe("r-1");
    await expect(response.json()).resolves.toEqual({ success: true, data: { n: 7 } });
  });

  it("an answer with no body (204) and an error answer with a body both pass through", async () => {
    const none: FetchLike = async () => new Response(null, { status: 204 });
    const empty = await boundedFetch(none, () => BOUND_MS)("/x", { method: "POST" });
    expect(empty.status).toBe(204);
    await expect(empty.text()).resolves.toBe("");

    const refused: FetchLike = async () =>
      new Response(JSON.stringify({ success: false, error: { code: "AUTH.REAUTH_REQUIRED" } }), { status: 401 });
    const answer = await boundedFetch(refused, () => BOUND_MS)("/x", { method: "POST" });
    expect(answer.status).toBe(401);
    await expect(answer.json()).resolves.toEqual({ success: false, error: { code: "AUTH.REAUTH_REQUIRED" } });
  });

  it("a slow body that completes inside the bound is not cut off", async () => {
    const slow: FetchLike = async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          async start(controller) {
            controller.enqueue(new TextEncoder().encode('{"ok":'));
            await new Promise((resolve) => setTimeout(resolve, 5));
            controller.enqueue(new TextEncoder().encode("true}"));
            controller.close();
          },
        }),
        { status: 200 },
      );
    const response = await boundedFetch(slow, () => BOUND_MS * 10)("/x", { method: "GET" });
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("bounding an already bounded fetch returns it unchanged, so one request never carries two timers", async () => {
    const signals: Array<AbortSignal | null | undefined> = [];
    const inner: FetchLike = async (_input, init) => {
      signals.push(init.signal);
      return new Response("{}", { status: 200 });
    };
    const once = boundedFetch(inner, () => BOUND_MS);
    const twice = boundedFetch(once, () => BOUND_MS);
    expect(twice).toBe(once);
    await twice("/x", { method: "GET" });
    // One wrapper: the inner fetch sees exactly one abort signal, the one this bound owns.
    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);
  });
});
