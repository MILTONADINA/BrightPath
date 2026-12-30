# Security Penetration Test Report

**Generated:** 2026-12-07 22:34:47 UTC

# Executive Summary

A defensive second-opinion review of the local synthetic staging deployment **BrightPath** at `https://bp-staging-b.localhost:19443`, restricted to unauthenticated, non-mutating HTTP checks on that single origin.

**Overall risk posture: good, with one functional gap.**

The origin is unusually well hardened for a staging build. The content-security-policy is strict (`script-src 'self'`, no inline script, `object-src 'none'`, `frame-ancestors 'none'`), `nosniff` and `X-Frame-Options: DENY` are uniform across both the static and API surfaces, TLS 1.0/1.1 are refused outright, no `Server` banner is exposed, and no error body leaks a stack trace, SQL fragment or filesystem path. The CORS policy — the control most likely to turn a credentialed session into a cross-origin read primitive — was tested across seven origin variants and is a genuine **exact-match single-origin allowlist** with no reflection and no wildcard. Method handling is sound: no mutating verb beyond the intended `POST` is accepted, and no redirect anywhere on the origin escapes it.

**Key finding**

One medium-severity issue: the origin's only credential entry point, `POST /api/v1/auth/web-session/login`, refuses **every** request with `403 FORBIDDEN` and an unregistered error key, across twelve request permutations. No `Set-Cookie` is ever issued, so the `AUTH.SESSION.REQUIRED` / "sign in again" state that protected resources advertise has no way to be satisfied on this deployment.

**Business impact**

- No data exposure was demonstrated — the gap is a capability gap, not a leak.
- The consequence is that every session-scoped capability is untestable from outside: roles, tenants, the CSRF and idempotency controls, and the entire authenticated API remain unverifiable on this build.
- Because build-time configuration ships in the public bundle, the client-side contract is fully readable before any attack, which lowers the value of anything hidden only by the UI.

**Overarching remediation theme:** make the deployment's advertised capabilities reachable — register the web-session surface so a session can actually be established, then re-test the authenticated half of the application, which this review could not reach.

# Methodology

Conducted per **OWASP WSTG** with OWASP Top 10 and CWE-based severity calibration.

**Engagement type:** black-box external test, defensive second opinion.

**Scope:** one origin only, `https://bp-staging-b.localhost:19443`, reached with a fixed host/SNI mapping and no redirects leaving that origin. No other host, port, staging instance or third party was contacted. The model endpoint on the same address was transport only and never treated as a target.

**Constraints:** non-destructive and unauthenticated only; `GET`, `HEAD`, `OPTIONS` plus an empty `POST` to the web-session login route; no authenticated actions, no record mutation, no account creation, no source edits, no data deletion. Capped at 5 requests per second with a single worker, and the whole engagement was bounded to 30 minutes.

**Activities performed:**

- Reconnaissance and attack-surface mapping of both the static SPA surface and the JSON API, including JS bundle analysis to recover the client-side route and API contract.
- Authentication and session-model validation of the web-session login and status routes.
- CORS / origin-policy testing across seven `Origin` variants plus preflight, with determinism re-checks.
- Transport and header-posture review: TLS version and cipher negotiation, security-header uniformity across surfaces, HSTS configuration, cache-control correctness.
- Method and verb handling review, redirect and host-escape review.
- Coverage ledger maintenance with explicit closure states, so cleared surfaces are distinguishable from unvisited ones.

# Technical Analysis

**Severity model** reflects demonstrated impact on this origin: a refusal counts only when it blocks something the deployment itself advertises.

**1. Web-session login refuses every request — Medium, CVSS 5.3, CWE-306** (`/api/v1/auth/web-session/login`)

The route returns `403 FORBIDDEN` for all twelve permutations tested (empty body, `application/octet-stream`, malformed JSON, unknown fields, non-string values, a 5000-character value, duplicate `Content-Type`, wrong-case header names, and two `X-BrightPath-Surface` values), each time a byte-identical 482-byte envelope. The distinguishing evidence is that the error carries `message_key: "error.unregistered"` while every sibling error on the origin resolves a registered key — `error.auth.session.required`, `error.resource.not_found`. The key reads as a surface-registration gate firing before the handler rather than a decided policy. Load-bearing corroboration: **no `Set-Cookie` appears on any response on this origin**, including the allowlisted-origin login and the `204` preflight, while `GET /api/v1/users` advertises `retryability: "after_user_action"` and `client_transition: "sign_in_again"` — naming the very transition the login route refuses. Rated medium rather than higher because it is a capability gap with no demonstrated data exposure behind it; only malformed JSON differs, returning `400 BAD_REQUEST`, which proves body parsing runs ahead of the gate.

**2. Cleared surfaces — controls confirmed present, not merely absent**

- **CORS origin policy:** exact-match allowlist, no reflection. Only the exact same-origin value earns `Access-Control-Allow-Origin`; `null`, `http://` downgrade, `x.` subdomain, `.evil.com` suffix, case-varied host, empty and absent `Origin` all receive a byte-identical `401` with no ACAO and no `Vary`. Reproduced deterministically, ruling out the cross-origin credentialed-read hypothesis.
- **Preflight:** a separate origin-gated control that runs *after* routing — allowlisted origin gets `204` with a disclosed method and header contract; any other origin is refused at the router as `404` with zero CORS headers.
- **Transport:** TLS 1.0/1.1 refused with alert 70; TLS 1.2/1.3 accepted, TLS 1.3 negotiated.
- **Header uniformity:** identical CSP, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, COOP/CORP and Permissions-Policy on all four sampled exchanges across both surfaces.
- **Methods and redirects:** `OPTIONS /` → `Allow: GET, HEAD`; `PUT /` → `405` with `Allow: GET, HEAD`; `DELETE` on the login route → `404`. No redirect anywhere on the origin, so no `Location` host-escape surface.
- **Error surface:** no stack traces, SQL, framework banners or filesystem paths in any body; JSON envelope only, with a correlation id mirrored into the body.

**Systemic themes**

- **Advertised capability vs. reachable capability.** The client bundle publishes a large contract — a BFF session, CSRF and idempotency headers, a multi-role principal with `assurance` and `mfaRequired`, and third-party webhook callbacks — while the server-side surface exposes only three reachable API routes. The gap is configuration and registration, not code quality.
- **Client-only controls are untestable here.** The CSRF header, the idempotency key and the principal-shape checks are all declared in the bundle; none could be exercised because no session can be established. Notably the granted `Access-Control-Allow-Headers` list contains neither the client's `X-BP-CSRF` header nor an equivalent, which is an unconfirmed candidate rather than a proven defect.
- **Public configuration leakage.** Build-time configuration including an absolute upstream API origin and a 32-byte storage key ships inside the immutable public bundle. Reconnaissance value only, absent proof it guards anything secret.

**Coverage ledger:** nine surfaces assessed and closed — one reported, four cleared as no-issue, four ruled out on a named control. Two rows remain genuinely open and are named below.

# Recommendations

**Immediate**

1. **Register or repair the web-session login surface.** The `error.unregistered` key indicates a surface-registration gate rather than an authentication decision. Determine the correct registration input — the preflight discloses an `X-BrightPath-Surface` header whose valid value is unproven, and `web` / `webapp` both left the `403` unchanged — or correct the route registration so the handler is reached. Until then no session, cookie, role or tenant-scoped read is reachable on this origin.
2. **Re-run the authenticated pass once a session exists.** Every control below is currently untestable: cookie attributes (`HttpOnly`, `Secure`, `SameSite`, `Path`, `Domain`), the CORS policy with credentials attached, and the CSRF and idempotency checks on mutating calls.

**Short term**

3. **Align the CSRF header with the granted preflight contract.** `X-BP-CSRF` is attached by the client on every non-idempotent method but does not appear in the `Access-Control-Allow-Headers` list the `204` discloses. Confirm whether a real cross-origin page can preflight it; if not, either add it to the grant or drop the client-side dependency.
4. **Exercise the rate limiter deliberately.** Three tiers (5 / 30 / 120) are disclosed in response headers but no `429` was ever observed at 5 requests per second. Drive one safe API path to the limit and record the `429` shape, the `Retry-After` semantics and whether the limit is keyed per IP, per route or per session — this decides whether any enumeration path is feasible at all.
5. **Reach the webhook callbacks.** `/api/mpesa-callback`, `/api/sms-callback` and `/api/whatsapp-callback` are the only surfaces whose caller is untrusted by definition, and they were never requested. They are the likeliest remaining home for signature-bypass, replay and injection issues.

**Medium term**

6. **Resolve the stale absolute API origin in the public bundle.** The build embeds an upstream API host while the server-side origin policy allows only this origin, and `connect-src 'self'` blocks anything else. Either remove the dead configuration or add the legitimate second origin deliberately, so the policy and the shipped config agree.
7. **Tidy the two low-value asymmetries.** Add `preload` to the `Strict-Transport-Security` value on `/api/*` responses to match the static surface, and stop emitting `access-control-allow-credentials: true` on responses that carry no `Access-Control-Allow-Origin`, where a browser ignores it. Separately, `/icon-512.png` carries JPEG bytes under a `.png` name while the manifest declares `image/png` — cosmetic, but worth correcting.
8. **Complete the API namespace map.** Only `/auth/web-session/login`, `/auth/web-session/status` and `/api/v1/users` were confirmed live; the `refresh` and `logout` routes named in the client contract were never requested. A bounded enumeration pass will turn the `401`-versus-`404` split into a real inventory, keeping in mind that on the static surface the SPA fallback answers `200 text/html` for unknown paths so status codes cannot discriminate there.

**Retest and validation.** Re-test item 1 first and confirm a `Set-Cookie` appears with correct `HttpOnly` / `Secure` / `SameSite` attributes and that the login route no longer returns an unregistered error key. Then re-test items 3 and 4, which are both blocked on that session. Finally re-run the CORS origin matrix against an authenticated `200` response — the allowlist is proven for anonymous `401`, `403`, `204` and `404` responses only, and the credentialed path is the one combination never observed.
