# Portal Content-Security-Policy notes

This documents the CSP shipped in [`vercel.json`](./vercel.json) for the portal
(the Vite + React SPA, which also serves the PWA fallback). `vercel.json` is
strict JSON and does not permit inline comments, so the rationale lives here.

## TL;DR

| Directive    | `'unsafe-inline'`? | `'unsafe-eval'`? | Status |
|--------------|--------------------|------------------|--------|
| `script-src` | NO                 | NO               | Tight — external hashed bundles only. Do not add either. |
| `style-src`  | YES (required)     | n/a              | Cannot be removed without an SSR/nonce migration. See below. |

## Why `script-src` has no `'unsafe-inline'` / `'unsafe-eval'`

Vite emits the application as external, content-hashed `<script type="module">`
files under `/assets/js/*`. The production `dist/index.html` contains **zero**
inline `<script>` bodies (verified: every `<script>` tag has a `src`). The app
also runs without runtime code evaluation (no `eval` / dynamic-function
construction), so no `'unsafe-eval'` is needed.

`script-src` is therefore kept to the origins the portal's own capabilities
need (see `vercel.json`), for example:

```
script-src 'self' https://cdn.jsdelivr.net https://js.stripe.com
```

- `'self'` — the hashed Vite bundles and service worker.
- `https://cdn.jsdelivr.net` — runtime CDN assets.
- `https://js.stripe.com` (and the other payment origins in `vercel.json`) —
  Stripe.js and the hosted payment redirects.

### Optional telemetry origins (INV-SEC-029)

Sentry and PostHog origins are **not** part of the standing policy. A provider's
origins (`TELEMETRY_CSP_ORIGINS` in `src/lib/telemetry/telemetry-gate.ts`)
appear in `connect-src`/`script-src` only while the recorded telemetry decision
(`src/lib/telemetry/telemetry-decision.ts`; question and answers in
`docs/product/owner-decisions/LB-26-TELEMETRY.md`) permits that provider. The
root `vercel.json`, `apps/portal/vercel.json`, `src/lib/security/cspPolicy.ts`
and `netlify.toml` are pinned to that decision by
`src/tests/lib/telemetry/telemetry-csp-sync.test.ts`, so recording a decision
means updating both the decision and the policy in the same change.

Do **not** add `'unsafe-inline'` or `'unsafe-eval'` here. Nothing in the build
requires them, and adding them would re-open the most dangerous XSS vector.

## Why `style-src` keeps `'unsafe-inline'` (and how to remove it later)

```
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com
```

`'unsafe-inline'` for **styles** cannot currently be removed, for two
independent reasons:

1. **Hand-written loading shell.** `index.html` ships an inline `<style>` block
   (the pre-React "Loading your school…" shell) so the first paint is not
   blocked on an external stylesheet. This is a static inline style.
2. **MUI v7 + Emotion runtime injection.** MUI/Emotion inject dynamic
   `<style>` elements into the document head at runtime as components mount.
   These styles are generated client-side and have no build-time hash.

A nonce-based policy (`style-src 'self' 'nonce-...'`) requires a **per-request
nonce** stamped into the HTML *and* threaded into Emotion's cache
(`createCache({ nonce })`) on every response. That needs a server that renders
HTML per request (SSR) or edge middleware that rewrites the response. The
portal is a **statically built Vite SPA served by Vercel with no SSR and no
middleware**, so there is no place to generate or inject a per-request nonce.

`'unsafe-inline'` on `style-src` is a far lower-risk concession than on
`script-src`: it permits style injection, not script execution.

### To remove `style-src 'unsafe-inline'` (future work)

This requires an architecture change, not a config tweak:

1. Migrate the portal shell to SSR (e.g. an SSR entry / edge function) or add
   Vercel routing middleware that can rewrite the HTML response.
2. Generate a cryptographic nonce per request; inject it into the CSP header
   and every `<style>`/inline-style emitter.
3. Configure Emotion's cache with that nonce (`createCache({ key, nonce })`)
   and move the loading-shell styles to a nonced/external sheet.
4. Replace `'unsafe-inline'` with `'nonce-<value>'` in `style-src`.

Until that migration lands, `'unsafe-inline'` on `style-src` is intentional and
must stay.
