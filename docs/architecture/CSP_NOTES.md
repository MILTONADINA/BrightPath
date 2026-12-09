# Portal Content-Security-Policy notes

This file supersedes `apps/portal/CSP_NOTES.md`. The older file says
`style-src 'unsafe-inline'` must stay and describes a single
Stripe-bearing policy, and both claims contradict the amended INV-SEC-002. It
is replaced by a pointer to this file.

These notes explain the portal CSP. `vercel.json` is strict JSON and cannot
hold comments, so the reasons live here. The normative rule is
**INV-SEC-002** in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, which
gate `[29]` (`scripts/check-portal-csp.mjs`) enforces. Where this file and the
clause disagree, the clause governs. Feature 79 (FR-009, FR-010) sets the
rollout.

## One authoritative header layer

| File | Role |
|------|------|
| repository-root `vercel.json` | **The only Vercel portal header layer.** Template for the generated effective Vercel configuration; carries every portal response header, both CSP headers included, unchanged by generation. |
| `apps/portal/vercel.json` | Non-authoritative build/routing template. It MUST define no header (gate `[29]`), so two layers can never intersect. Do not repoint the project root here. |
| `apps/portal/cloudflare/_headers` | Byte-for-byte copy of the root rules for the Cloudflare Pages host (INV-SEC-048 parity test). It is not a separate policy. |
| `deploy/selfhost/Caddyfile`, `deploy/selfhost/staging/Caddyfile.staging` | Alternative self-hosted origins, not an extra layer in front of Vercel. The `portal_headers` snippet alone owns portal policy, for both assets and SPA fallbacks; `/api` keeps backend policy. |

The checked-in files are inventory, not evidence. Release evidence comes from
the deployed responses, captured and evaluated by
`backend/src/common/security-content/header-policy.helper.ts` (FR-011).

Generate the effective root configuration before invoking Vercel with
`--local-config`; the routing token cannot be resolved by a build command.
Follow `docs/deployment/DEPLOYMENT_GUIDE.md` section 5.2 and its failure checks
(INV-SEC-142). Backend-origin changes do not require widening browser CSP.

## Profile-driven origins (O-79-2)

CSP provider origins come from the active release profile. No provider is
mandatory, Stripe included. `FIRST_SCHOOL_PORTAL_V1` has no payment, SMS,
email-in-browser, social, analytics or telemetry provider, so its policy
admits only:

- `'self'`, and
- the backend API host `https://brightpath-backend-delta.vercel.app`. LB-29
  replaces this host with the approved domain.

The table is `PROFILE_CSP_ORIGINS` in `scripts/check-portal-csp.mjs`.
Adding a provider origin for a later profile is one reviewed change to that
table and to the target policy. When ADR-007 signed profiles activate, the
table is read from the signed profile.

## Rollout: step 5 now, step 6 next

Feature 79 migration order step 5: the narrowed policy ships as
`Content-Security-Policy-Report-Only` beside the current enforced policy for one
release window. Browsers apply the old policy and report what the new one
would block.

| Header | Policy |
|--------|--------|
| `Content-Security-Policy` (enforced) | The legacy policy, frozen and narrowed. Gate `[29]` lets it lose sources and never gain one (`LEGACY_ENFORCED_SOURCES`). INV-SEC-085 removed `cdn.jsdelivr.net`, the unused Flutterwave, Paystack, Safaricom, MTN, Africa's Talking, Resend and Meta Graph origins, and replaced `https://*.supabase.co` with the exact production project origin (`SUPABASE_PROJECT_ORIGIN`), which the portal still needs to PUT bytes to backend-issued Storage upload capabilities. It still lists Stripe (the routed `StripePaymentsManager` / `StripePaymentDialog` code loads Stripe.js), Google Fonts (unused legacy allowances; the shared HTML no longer requests them), `img-src https:` (server-supplied image URLs) and `style-src 'unsafe-inline'`. The deployed-response evidence fails it, so it is a step-6 release blocker. |
| `Content-Security-Policy-Report-Only` (target) | `default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self' https://brightpath-backend-delta.vercel.app; frame-src 'self'; worker-src 'self'; manifest-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` |

The target policy differs from the legacy one in these ways:

- Payment (Stripe, Flutterwave, Paystack, Safaricom, MTN), SMS (Africa's
  Talking), email (Resend) and social (Meta Graph) origins are removed. The V1
  profile uses none of them.
- `https://*.supabase.co` is removed. Under ADR-005 the browser holds no
  provider token, and every portal call goes to NestJS. Any Supabase request
  that the report-only policy flags is the documented transitional
  non-conformance, and it must be gone before step 6.
- `https://cdn.jsdelivr.net` is removed. No portal source loads from it.
- Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) is removed. It is
  a third-party origin that the profile does not list. The portal no longer
  requests either endpoint, including its noscript fallback. It uses the existing
  system font stacks; no new font bytes or licence approval are assumed.
- `img-src https:` is removed. No profile-approved image origin exists.
- `style-src 'unsafe-inline'` is replaced by the empty-sheet hash (see the
  next section).
- No `report-uri` or `report-to` is set. O-79-7 forbids them in release-1
  production, so violations show only in the browser console. Staging
  collection goes through a throttled backend route, which is a separate item.

### Switching to step 6 (enforce)

Make one reviewed change:

1. In the root `vercel.json`, copy the `Content-Security-Policy-Report-Only`
   value into `Content-Security-Policy`, then delete the report-only entry.
2. Make the same change in `apps/portal/cloudflare/_headers` (INV-SEC-048).
3. In `scripts/check-portal-csp.mjs`, set `CSP_ROLLOUT_STEP = 6` and delete
   `LEGACY_ENFORCED_SOURCES`. The gate then requires the enforced policy to be
   the profile-exact target and forbids a report-only header.
4. Update this file (`docs/architecture/CSP_NOTES.md`).
5. Promote both self-hosted snippets together, including the self-hosted
   inventory switch/checks. Do not independently enforce the target there.

Do not switch until all of these preconditions hold:

- the report-only window has shown no open first-party violation;
- the production-built loading shell uses the same-origin `/shell.css` and
  its real-browser preservation tests pass;
- the portal makes no browser call to Supabase (ADR-005 BFF);
- font/resource preservation is proved using system fallbacks, reviewed local
  font bytes, or profile-approved origins.

Step 7 (HSTS preload) stays deferred until LB-29 approves the domain
lifecycle. The current HSTS value has no `preload`.

## Styles without `'unsafe-inline'`

The portal is a static Vite build on Vercel with no SSR and no middleware, so
no per-request nonce can exist. A nonce fixed at build time is public, so it is
not a nonce. The portal therefore uses hashes:

- `apps/portal/src/lib/csp-emotion-cache.ts` creates every Emotion cache in
  **speedy** mode. Emotion creates each `<style data-emotion>` container with
  an empty text node and adds every rule through `CSSStyleSheet.insertRule`.
  CSP does not govern CSSOM insertion.
- An empty container hashes to the SHA-256 of the empty string, so
  `'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='` admits it, and any
  injected `<style>` with content is still refused.
- React applies `style={…}` props through CSSOM, so they are unaffected. A
  parsed `style="…"` attribute stays refused.
- `App.tsx` provides that cache above every route. `DirectionProvider`'s
  LTR and RTL caches must also come from `createCspEmotionCache`.
- The pre-React loading shell uses `/shell.css`, with the same color-scheme
  and reduced-motion rules. It needs no inline-style exception.

## Self-hosted rollout and local browser fixture

Both Caddy hosts remain at feature 79 step 5. Their report-only target is the
reviewed hash-only target above with `connect-src 'self'` (the API is under
`/api` on the same origin), and `frame-src 'none'` (preserving the existing
self-hosted framing restriction). `scripts/selfhost-portal-policy.mjs` records
the exact target. The legacy enforced policy cannot gain sources; its remaining
`style-src 'unsafe-inline'` is a step-6 release blocker, not a decision receipt
or a claim that MUI requires unsafe inline CSS.

Self-hosted enforced policies also remove both unused Google font origins.
The Vercel and Pages report-only targets already omit them. Their legacy
enforced policies still admit them: narrowing repository-root `vercel.json`
(and its Pages mirror together, INV-SEC-048) is outside this worker's allowed
write paths. That inventory cleanup needs a scope-authorized follow-up; no
external font request remains in the shared portal artifact.

CTO T03 resolves static portal COEP to the root host's `credentialless` value,
with no approved host exception found in SECURITY §1.1 or feature 79. Both
Caddy snippets emit it only for static portal responses (including SPA
fallbacks and assets); they do not change the proxied JSON API/Auth/Storage
policy. The response evaluator checks portal applicability and includes COEP
in cross-environment drift evidence; absence is not equivalence to
`credentialless`. Native-client behavior is not a reason to disable browser
isolation. Browser font/resource preservation uses system fallback and
same-origin resources before this host value is admitted. No `require-corp`
policy or cross-origin-isolated/SharedArrayBuffer product requirement is added.

Authorized local-only checks (no shared Supabase or deployed target):

    pnpm --filter @brightpath/portal build
    pnpm --filter @brightpath/portal exec vite build --config e2e/fixtures/selfhost-styles/vite.config.ts
    node --test apps/portal/e2e/selfhost-headers-contract.check.mjs
    pnpm --filter @brightpath/portal exec playwright test --config playwright.selfhost.config.ts --workers=2

The loopback HTTP fixture serves production-built HTML/assets with each real
host's parsed policy. It records observed step-5 response headers and separately
trials target enforcement; it never changes host rollout state. Browser cases
exercise the pre-JavaScript shell, login, actual DirectionProvider LTR/RTL caches
(the isolated fixture does not activate Arabic for the release profile), and
denial of injected nonempty CSS. The JSON reporter at
`apps/portal/test-results/selfhost-headers-report.json` retains local observed
headers; `docs/audit/SELFHOST_PORTAL_HEADERS_LOCAL_20261206.json` retains a
source-bound extract. The isolated style fixture builds under `test-results`,
never into the production `dist` artifact.
These are preservation evidence only, not a deployed report-only window,
FR-011 signed release evidence, or permission to promote to step 6.

If a per-request layer is ever added, `createCspEmotionCache({ nonce })`
accepts its nonce, and the policy can use `'nonce-…'` instead of the hash.

## `script-src`

Vite emits the application as external, content-hashed module scripts. The
built `index.html` has no inline `<script>` body, and the app evaluates no code
at runtime. The target `script-src` is therefore `'self'` only, with
`script-src-attr 'none'`. Never add `'unsafe-inline'` or `'unsafe-eval'`.

No PostHog, Sentry or other browser telemetry host may appear in any header
file (LB-26 / OWNER-TELEMETRY-001 Option A, INV-SEC-055, gate `[29]`).
