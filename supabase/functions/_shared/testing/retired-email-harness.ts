// Observe a retired identity-email edge handler under the exact conditions in
// which it used to send: provider and service-role configuration present, a
// well-formed body, and an outbound transport that would ACCEPT a message.
//
// Identity email (SIGNUP_RESUME_LINK, SIGNUP_VERIFICATION_CODE,
// ONBOARDING_VERIFICATION_CODE) is a NestJS system email effect
// (EMAIL-SYSTEM-EFFECT; CLAUDE.md rule 3). A retired edge endpoint must answer
// a fixed, non-identifying 410 and must reach no provider, no Supabase REST/RPC
// and no other function. Every outbound request goes through `fetch` in the
// edge runtime (supabase-js and functions.invoke included), so a recording
// stub that would succeed is the strongest observable proof of "no send": a
// regression that re-enables delivery is recorded here instead of failing on a
// missing provider.
import { assertEquals } from "https://deno.land/std@0.220.0/assert/mod.ts";

import type { EdgeHandler } from "./serve-capture.ts";

export const RETIRED_EDGE_ERROR = "This legacy edge endpoint has been retired";
export const RETIRED_EDGE_CODE = "EDGE_ENDPOINT_RETIRED";

export interface RetiredOutcome {
  status: number;
  text: string;
  body: unknown;
  /** URL of every outbound request the handler attempted. */
  outbound: string[];
}

/** Configure every credential the pre-retirement handlers needed to send. */
export function configureFormerSendEnvironment(): void {
  Deno.env.set("SUPABASE_URL", "https://stub.supabase.test");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-role-key-for-tests");
  Deno.env.set("RESEND_API_KEY", "resend-key-for-tests");
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input;
  return input instanceof URL ? input.href : input.url;
}

/** Drive `handler` with `request` while recording any outbound request. */
export async function observeRetired(
  handler: EdgeHandler,
  request: Request,
): Promise<RetiredOutcome> {
  const outbound: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (
    input: string | URL | Request,
    _init?: RequestInit,
  ): Promise<Response> => {
    outbound.push(requestUrl(input));
    return Promise.resolve(
      new Response(JSON.stringify({ id: "message-would-be-accepted" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  };
  try {
    const response = await handler(request);
    const text = await response.text();
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    return { status: response.status, text, body, outbound };
  } finally {
    globalThis.fetch = realFetch;
  }
}

/** The fixed refusal: 410, a body naming only the NestJS replacement, no send. */
export function assertRefusedWithoutSend(
  outcome: RetiredOutcome,
  replacement: string,
): void {
  assertEquals(outcome.status, 410, "a retired endpoint must answer 410");
  assertEquals(outcome.body, {
    error: RETIRED_EDGE_ERROR,
    code: RETIRED_EDGE_CODE,
    replacement,
  });
  assertEquals(
    outcome.outbound,
    [],
    "a retired identity-email endpoint must make no provider, database or function request",
  );
}

/** A JSON POST shaped like the endpoint's former genuine request. */
export function jsonPost(
  url: string,
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
