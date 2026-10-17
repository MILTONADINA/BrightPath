// Regression tests for R46-03: send-invitation-email was the lone un-hardened
// send-* sibling — it gated only on `if (!authHeader) 401` (header PRESENCE) and
// then sent arbitrary HTML email through BrightPath's Resend/SendGrid account
// with UNESCAPED, attacker-controlled reflected fields (inviter_name / role /
// school_name / invitation_url). Any anon-key holder (the key ships in every
// client bundle) or low-privilege tenant member could relay arbitrary phishing
// HTML to an arbitrary recipient.
//
// The first fix routed every caller through the shared `authorizeSendCaller`
// gate (rejecting the anon key / missing / invalid tokens, fail-closed), escaped
// every reflected field, and rejected non-http(s) invitation URLs. That still
// accepted any valid tenant user even though the recipient and URL are not
// bound to a persisted invitation. The follow-up fix requires the gate's
// service-role result, preventing a student/parent from using the endpoint as a
// BrightPath-branded phishing relay. Behavioral coverage below proves the
// service-only predicate; static assertions lock its wiring into the serving
// entrypoint.
//
// Run: deno test --allow-read supabase/functions/send-invitation-email/index_test.ts
import {
  assert,
  assertEquals,
  assertFalse,
  assertStringIncludes,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
// Import the pure helpers from the non-serving module so the test does not load
// index.ts (which calls serve() -> would need --allow-net). (R46-03)
import {
  escapeHtml,
  generateInvitationEmail,
  isHttpUrl,
} from "./email-template.ts";
import { isInvitationEmailServiceCaller } from "./service-authorization.ts";

const SRC_URL = new URL("./index.ts", import.meta.url);
const src = await Deno.readTextFile(SRC_URL);

// --- Auth gate wiring (fails against the pre-fix header-presence source) ----
Deno.test("R46-03: imports + calls the authorizeSendCaller gate", () => {
  assert(
    src.includes('from "../_shared/send-auth.ts"') &&
      src.includes("authorizeSendCaller(req)"),
    "send-invitation-email must verify the caller via authorizeSendCaller",
  );
});

Deno.test("R46-03: short-circuits on the gate's error result (401 anon/missing)", () => {
  assert(
    src.includes('if (auth.kind === "error")') &&
      src.includes("auth.status"),
    "must reject unauthenticated/anon callers via the gate, returning its status",
  );
  // The pre-fix bare header-presence check must be gone — it is what let any
  // anon-key holder send. (`!authHeader` was the only auth before the fix.)
  assertFalse(
    src.includes("if (!authHeader)"),
    "the header-presence-only check must be replaced by the gate",
  );
});

Deno.test("invitation email authorization accepts only the service caller", () => {
  assert(isInvitationEmailServiceCaller({ kind: "service" }));
  assertFalse(
    isInvitationEmailServiceCaller({ kind: "user" }),
    "a verified tenant user must not directly dispatch arbitrary invitation mail",
  );
  assertFalse(isInvitationEmailServiceCaller({ kind: "error" }));
});

Deno.test("send-invitation-email wires the service-only check after authentication", () => {
  assert(
    src.includes("authorizeSendCaller(req)") &&
      src.includes("if (!isInvitationEmailServiceCaller(auth))"),
    "the serving endpoint must reject authenticated user callers after verifying the bearer",
  );
  assert(
    src.includes("jsonResponse(req, 403"),
    "a valid but non-service caller must receive 403",
  );
});

Deno.test("invitation delivery reserves and completes a durable replay before provider effects", () => {
  assert(
    src.includes("requireDeliveryIdempotencyKey(req)") &&
      src.includes("await reserveDeliveryReplay(") &&
      src.includes("await completeDeliveryReplay("),
    "invitation sends must use the shared durable delivery replay contract",
  );
  const reserveAt = src.indexOf("await reserveDeliveryReplay(");
  const providerAt = src.indexOf('fetch("https://api.resend.com/emails"');
  assert(
    reserveAt >= 0 && providerAt > reserveAt,
    "the replay reservation must commit before the provider call",
  );
});

Deno.test("provider rejection is cached while unresolved provider effects return in_doubt", () => {
  assertEquals(
    src.match(/Email provider rejected the invitation/g)?.length ?? 0,
    2,
  );
  assert(
    src.includes("deliveryReservationOpen") &&
      src.includes("in_doubt: true") &&
      src.includes("jsonResponse(req, 409"),
    "a thrown provider/completion path must preserve the open replay as ambiguous",
  );
});

Deno.test("replay identity is stable when Supabase regenerates the recovery URL", () => {
  const identity = src.slice(
    src.indexOf("buildDeliveryReplayIdentity({"),
    src.indexOf("const replayDb"),
  );
  assert(identity.includes("email.trim().toLowerCase()"));
  assert(identity.includes("role"));
  assert(
    !identity.includes("invitation_url"),
    "a new recovery token must replay the original account delivery, not conflict or resend",
  );
});

Deno.test("R46-03: validates the invitation_url is http(s) before embedding", () => {
  assert(
    src.includes("isHttpUrl(invitation_url)"),
    "a non-http(s) invitation_url must be rejected",
  );
});

// --- Behavioral: reflected fields are HTML-escaped -------------------------
Deno.test("R46-03: escapeHtml neutralizes the 5 HTML-significant chars", () => {
  assertEquals(
    escapeHtml(`<script>"&'`),
    "&lt;script&gt;&quot;&amp;&#39;",
  );
});

Deno.test("R46-03: a <script> field is escaped in the rendered HTML", () => {
  const html = generateInvitationEmail({
    invitation_url: "https://app.brightpath.edu/invite?token=abc",
    inviter_name: '<script>alert("xss")</script>',
    role: "<img src=x onerror=alert(1)>",
    school_name: "Evil & Co </strong>",
  });
  // The raw injected markup must NOT appear...
  assertFalse(
    html.includes("<script>alert"),
    "an injected <script> must not be reflected unescaped",
  );
  assertFalse(
    html.includes("<img src=x onerror"),
    "an injected <img onerror> must not be reflected unescaped",
  );
  // ...and its escaped form must be present instead.
  assertStringIncludes(
    html,
    "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;",
  );
  assertStringIncludes(html, "Evil &amp; Co &lt;/strong&gt;");
});

Deno.test("R46-03: a quote-bearing invitation_url cannot break out of the href", () => {
  const html = generateInvitationEmail({
    invitation_url: 'https://app.brightpath.edu/"><script>alert(1)</script>',
    inviter_name: "Admin",
    role: "TEACHER",
    school_name: "Demo School",
  });
  assertFalse(
    html.includes('"><script>'),
    "an embedded quote in the url must be escaped, not break the attribute",
  );
});

// --- Behavioral: invitation_url scheme validation --------------------------
Deno.test("R46-03: isHttpUrl accepts http(s) and rejects everything else", () => {
  assert(isHttpUrl("https://app.brightpath.edu/invite?token=abc"));
  assert(isHttpUrl("http://localhost:8080/invite"));
  assertFalse(isHttpUrl("javascript:alert(1)"), "javascript: must be rejected");
  assertFalse(
    isHttpUrl("data:text/html,<script>alert(1)</script>"),
    "data: URLs must be rejected",
  );
  assertFalse(isHttpUrl("not a url"), "non-URL input must be rejected");
  assertFalse(
    isHttpUrl("ftp://example.com/x"),
    "non-http schemes must be rejected",
  );
});
