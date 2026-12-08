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
| repository-root `vercel.json` | **The only portal header layer.** Template for the generated effective Vercel configuration; carries every portal response header, both CSP headers included, unchanged by generation. |
| `apps/portal/vercel.json` | Non-authoritative build/routing template. It MUST define no header (gate `[29]`), so two layers can never intersect. Do not repoint the project root here. |
| `apps/portal/cloudflare/_headers` | Byte-for-byte copy of the root rules for the Cloudflare Pages host (INV-SEC-048 parity test). It is not a separate policy. |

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
| `Content-Security-Policy` (enforced) | The legacy policy, frozen and narrowed. Gate `[29]` lets it lose sources and never gain one (`LEGACY_ENFORCED_SOURCES`). INV-SEC-085 removed `cdn.jsdelivr.net`, the unused Flutterwave, Paystack, Safaricom, MTN, Africa's Talking, Resend and Meta Graph origins, and replaced `https://*.supabase.co` with the exact production project origin (`SUPABASE_PROJECT_ORIGIN`), which the portal still needs to PUT bytes to backend-issued Storage upload capabilities. It still lists Stripe (the routed `StripePaymentsManager` / `StripePaymentDialog` code loads Stripe.js), Google Fonts (`index.html`), `img-src https:` (server-supplied image URLs) and `style-src 'unsafe-inline'`. The deployed-response evidence fails it, so it is a step-6 release blocker. |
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
  a third-party origin that the profile does not list. Until the fonts are
  self-hosted, browsers fall back to the system font stack. See the open
  question below.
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

Do not switch until all of these preconditions hold:

- the report-only window has shown no open first-party violation;
- the `index.html` loading-shell `<style>` block no longer ships inline (it
  moved to a `'self'` stylesheet);
- the portal makes no browser call to Supabase (ADR-005 BFF);
- the web fonts are self-hosted, or the profile lists their origins.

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
- The one remaining inline `<style>` is the pre-React loading shell in
  `index.html`. Vite rewrites inline HTML styles at build time, so a source
  hash would not match the built bytes. The shell styles move to a `'self'`
  stylesheet before step 6. Until then, the report-only policy reports the
  shell.

If a per-request layer is ever added, `createCspEmotionCache({ nonce })`
accepts its nonce, and the policy can use `'nonce-…'` instead of the hash.

## `script-src`

Vite emits the application as external, content-hashed module scripts. The
built `index.html` has no inline `<script>` body, and the app evaluates no code
at runtime. The target `script-src` is therefore `'self'` only, with
`script-src-attr 'none'`. Never add `'unsafe-inline'` or `'unsafe-eval'`.

No PostHog, Sentry or other browser telemetry host may appear in any header
file (LB-26 / OWNER-TELEMETRY-001 Option A, INV-SEC-055, gate `[29]`).
