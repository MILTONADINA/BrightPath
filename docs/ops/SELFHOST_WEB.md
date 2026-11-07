# Self-hosted web surfaces on Cloudflare Pages

Status: portal Pages assets and `/api` proxy are implemented and tested in the
repository. Nothing has been deployed. No Cloudflare, Vercel or Supabase call
has been made. Marketing stays on Next.js with per-request rendering; see §3.

Source: final exit strategy §4.1, §4.2, §4.4 (`final-strategy.md`, owner-local).

## 1. Portal (Vite SPA) on Cloudflare Pages

### Project settings

| Setting | Value | Why |
|---|---|---|
| Root directory | `apps/portal` | `functions/` must sit inside the Pages root; repo-root `functions/` is outside the allowed paths. |
| Install command | `cd ../.. && pnpm install --frozen-lockfile` | pnpm workspace; the lockfile is at the repo root. Not run against Cloudflare. |
| Build command | `pnpm run build && node ../../scripts/cloudflare-pages-assets.mjs` | `build` is `node ../../scripts/portal-production-build.mjs`; the second step copies the routing files into `dist`. |
| Build output directory | `dist` | Vite output. |
| Node version | `>=20` (`apps/portal/package.json` engines) | |

The Vercel config runs `scripts/portal-typecheck-ratchet.sh` before the build
(`apps/portal/vercel.json` `buildCommand`). The Pages build command above does
not. Add it to the Pages build command if the typecheck ratchet must gate the
Pages build as it does Vercel. See §5, open item 3.

### Files

- `apps/portal/functions/api/[[path]].ts`: Pages Function for `/api/*`. Logic in
  `apps/portal/src/lib/bff/api-proxy.ts`.
- `apps/portal/cloudflare/_headers`: derived from the repository-root
  `vercel.json` (the production Vercel config, per `scripts/check-portal-csp.mjs`):
  same paths, headers and CSP. The parity test reads that file (INV-SEC-048).
  Kept outside `public/` because INV-SEC-047 forbids `/api` references under
  `public/`, and the CSP lists API hosts.
- No `_redirects` file. Cloudflare applies `_redirects` "regardless of whether or
  not an asset matches", so `/* /index.html 200` would serve `index.html` for
  `/assets/*.js` and `.css`. The SPA fallback is Pages' built-in behaviour: with no
  top-level `404.html` in the output, any path that is not a static asset serves `/`.
- `scripts/cloudflare-pages-assets.mjs`: copies `_headers` into `dist/` and refuses
  an output that contains `404.html` or `_redirects`.

### /api proxy behaviour

- Path and query are forwarded unchanged to `BACKEND_ORIGIN`.
- `Cookie`, `Origin`, `Sec-Fetch-*` and the CSRF header are forwarded unchanged.
  The backend's Origin, Fetch Metadata and CSRF checks depend on them.
- The portal `Host` is not forwarded. The upstream URL carries the backend host;
  the portal host is sent as `X-Forwarded-Host`.
- Client-supplied forwarding headers (`X-Forwarded-For`, `X-Real-IP`,
  `Forwarded`, `CF-Connecting-IP`, and the others listed in INV-SEC-050) are
  dropped. `X-Forwarded-For` is set once, from `CF-Connecting-IP` when it is a
  valid address, and is absent otherwise. The backend trusts one hop.
  Open: whether the Vercel edge in front of the backend appends to or overwrites
  `X-Forwarded-For` is not verified here. The owner decision record
  (OWNER_DECISIONS_2026-10-07, D3-SESSION) says Vercel overwrites it, which would
  make the backend see the Function's egress address instead of the client.
- Redirects are returned to the browser, not followed.
- Upstream `Set-Cookie` is returned unchanged. The BFF cookie is `__Host-`
  prefixed with no `Domain`, so it binds to the portal origin.
- `BACKEND_ORIGIN` must be `https://` with no path, or `http://` to
  `localhost`/`127.0.0.1` for local development. Otherwise the proxy answers
  `503` without calling the backend.

### Environment variables (names only)

Pages variable (runtime, used by the Function):

- `BACKEND_ORIGIN`: the backend origin, e.g. the current NestJS origin. Scheme
  and host only; no `/api` suffix (the path is forwarded from the request).

Build-time portal variables (`VITE_*`, read by `apps/portal/src`):

- `VITE_API_URL`: leave unset for same-origin. The client falls back to
  `/api/v1` (`apps/portal/src/lib/api/backend-api-client.ts`).
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`,
  `VITE_SUPABASE_ANON_KEY`: transitional browser Supabase config (ADR-005). Set
  only to the values the Vercel project uses today, unchanged.
- `VITE_ENV`, `VITE_APP_VERSION`, `VITE_ENABLE_PWA`, `VITE_SENTRY_DSN`,
  `VITE_ANALYTICS_ENDPOINT`, `VITE_RECAPTCHA_SITE_KEY`, `VITE_STORAGE_ENCRYPTION_KEY`,
  `VITE_SANDBOX`, `VITE_ENABLE_WEB_VITALS`, `VITE_ENABLE_AXE_AUTO`,
  `VITE_API_BASE_URL`: carry over from the Vercel project by name. Do not paste
  values into tickets, docs or logs.

### Verification (run before cutover)

Local, already run in this repository:

- `cd apps/portal && npx vitest run src/tests/deploy/` covers the header/CSP
  parity with `apps/portal/vercel.json` (INV-SEC-048) and the proxy headers,
  status and fail-closed behaviour (INV-SEC-049).
- `node scripts/check-spec-traceability.mjs` covers the two new clauses.

Not yet run (needs a Pages preview, owner-authorized):

- Pages preview: `curl -sI https://<preview>/` and compare the header names and
  values with `apps/portal/vercel.json`.
- `curl -sI https://<preview>/api/v1/health` (or any public route) and confirm the
  response comes from the backend (`Set-Cookie`, `X-Forwarded-Host` handling).
- Confirm that a `/api/*` request reaches the Function, that `/assets/<hash>.js`
  is served as JavaScript (not `index.html`), and that a deep link such as
  `/portal/settings` serves the SPA shell.
- Confirm `_headers` applies to the static portal only. Whether `/*` headers also
  apply to Function responses was not verified here; backend responses carry
  their own headers.

### Cutover

1. Create the Pages project (settings above), set `BACKEND_ORIGIN` and the
   `VITE_*` names, deploy a preview.
2. Run the preview checks above. Login, refresh, logout and one authenticated
   read must work through `/api` in the preview origin.
3. Attach the custom domain to Pages. Keep the Vercel project deployed and
   unchanged until the domain has run on Pages for an agreed period.
4. Rollback: point the domain back to Vercel. The Vercel project was not
   modified. Owner decision needed on the rollback window (§5).

## 2. Header drift between the two Vercel configs

The repository has two Vercel configs. They differ, and production uses the
root one (`scripts/check-portal-csp.mjs`: the project is linked at the repo root,
and the root file was verified live). `_headers` now follows the root file.
Round 2 changed the source: the parity test read `apps/portal/vercel.json`
before, which is the fallback only. The two files still differ on
`Cross-Origin-Embedder-Policy` (root only: `credentialless`),
`Permissions-Policy` (root: `geolocation, microphone, camera` only; portal adds
`payment, usb, magnetometer, gyroscope, accelerometer`),
`Cross-Origin-Resource-Policy` (root `same-origin`; portal `cross-origin`), and
the `/sw.js` rule with `Service-Worker-Allowed` (portal only, so the Pages file
no longer carries it). Both carry the same CSP string.

Consequence for cutover: the Pages host now matches production headers, but
`/sw.js` gets no `no-cache` rule, which matches what production serves today.
Owner decision needed on whether that rule should exist in production (§5, item 1).

## 3. Marketing (Next.js): SSR or SSG

Result: not fully static. Keep it dynamic. No `output: 'export'` flag was added.

Evidence (`pnpm --filter marketing build`, unchanged baseline, repository
state at `8e9d08e59`): the route table marks every route dynamic.

```
┌ ƒ /
├ ƒ /_not-found
├ ƒ /contact
├ ƒ /features
├ ƒ /pricing
├ ƒ /privacy
├ ○ /robots.txt
├ ○ /sitemap.xml
└ ƒ /terms
ƒ Proxy (Middleware)
```

Why the pages are dynamic, and what a static export would lose:

- `apps/marketing/src/app/layout.tsx` calls `headers()` to read the per-request
  `x-nonce`. The comment there says this opts all pages into dynamic rendering.
- `apps/marketing/src/proxy.ts` generates a fresh nonce and a nonce-based
  `Content-Security-Policy` for every request (`buildContentSecurityPolicy`,
  `apps/marketing/src/lib/security.ts`, `script-src 'nonce-…' 'strict-dynamic'`).
- A static export has no request, so it cannot emit that policy. `proxy.ts` does
  not run on a static export. The CSP would have to become a hash-based policy on
  Pages `_headers`, which is a security-model change (`'strict-dynamic'` and the
  nonce scheme are replaced), not a build flag.
- The contact page has no form and no request (`apps/marketing/src/app/contact/page.tsx`),
  so no feature would be lost apart from the CSP.

Decision for the owner (strategy §4.1 Marketing row): (a) hash-CSP and
`output: 'export'` on Pages, or (b) keep the per-request CSP and run the OpenNext
Cloudflare adapter on Workers. Option (b) is not implemented or verified here.
Its gaps are: the adapter is not in `apps/marketing/package.json`; Next.js 16.x
compatibility with the adapter is unverified; and the Workers free-tier limits
(strategy §4.1) are a budget assumption, not measured here.

Blocker for any marketing build proof on this checkout: `pnpm --filter marketing
build` exits 1 before any route is generated, on the unchanged base. The output
is `Error [SecurityFatalError]: Your version of Next.js is affected by a known
security vulnerability.` Upgrading Next.js changes the lockfile and is out of
scope for this change. The Vercel marketing build is therefore not re-proven
here either.

## 4. Cutover checklist (summary)

1. Owner decides §2 (authoritative headers) and §5 items 1–4.
2. Pages project created per §1. Env names set. Preview deployed.
3. Preview checks in §1 pass and are recorded.
4. Custom domain moved to Pages, Vercel kept as rollback.
5. Marketing decision (§3) and Next.js upgrade made before marketing moves.

## 5. Open items for the owner

1. Which Vercel header set is authoritative (root vs `apps/portal`), given the drift in §2.
2. Marketing path: hash-CSP static export, or OpenNext on Workers (§3).
3. Whether the Pages build command should run `scripts/portal-typecheck-ratchet.sh`
   as Vercel does.
4. Next.js upgrade (SecurityFatalError, §3) before any marketing build proof.
5. Rollback window for the Vercel project after domain cutover.
6. The `connect-src` in the CSP still names `https://brightpath-backend-delta.vercel.app`.
   It is kept for parity. Removing it belongs to the host move, not this change.
