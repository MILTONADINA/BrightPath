# BrightPath — Domain Configuration Guide

> Execute this guide when custom domains are purchased.
> Estimated time: 30 minutes (DNS propagation may take up to 24 hours).

---

## 1. marketing-plum-sigma.vercel.app → Marketing Site (Vercel)

1. Vercel Dashboard → Marketing project → Settings → Domains
2. Add `marketing-plum-sigma.vercel.app`
3. DNS: Add CNAME record:
   - Host: `@` (or root)
   - Value: `cname.vercel-dns.com`
   - OR A record: `76.76.21.21`
4. Add `www.marketing-plum-sigma.vercel.app` → redirect to `marketing-plum-sigma.vercel.app`

## 2. bright-path-ten.vercel.app → Portal (Vercel)

1. Vercel Dashboard → Portal project → Settings → Domains
2. Add `bright-path-ten.vercel.app`
3. DNS: Add CNAME record:
   - Host: `app`
   - Value: `cname.vercel-dns.com`
4. Record the approved backend HTTPS origin as deployment-day `BACKEND_ORIGIN`
   and export it in the deployment shell (no `/api` suffix).
5. Generate configuration and deploy with `--local-config` using
   `docs/deployment/DEPLOYMENT_GUIDE.md` section 5.2. Do not submit the template
   directly or interpolate it in the build command.

## 3. brightpath-backend-delta.vercel.app → Backend (Vercel)

1. Vercel Dashboard → backend project → Settings → Domains
2. Add `brightpath-backend-delta.vercel.app`
3. DNS: Add CNAME record:
   - Host: `api`
   - Value: `cname.vercel-dns.com`
4. Update Vercel env vars:
   - `FRONTEND_URL` = `https://bright-path-ten.vercel.app`
5. Redeploy backend

## 4. Update CORS

After all domains are live:
- Backend `FRONTEND_URL` → `https://bright-path-ten.vercel.app`
- Portal browser calls remain relative `/api/v1`; no public backend URL setting
- Regenerate routing with `BACKEND_ORIGIN` and run deployment guide section 5.4.
  Expected: `PASS: same-origin API returns JSON, not the SPA`. Stop promotion on
  failure; do not bypass BFF or widen CSP to repair routing.

## 5. Flutter App Update

Rebuild with new dart-defines:
```bash
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://brightpath-backend-delta.vercel.app/api/v1
```
Submit updated AAB to Play Store.

## 6. M-Pesa Callback URL

Do not register or re-enable a production callback while ADR-007 is Proposed and
no release profile is approved. The checked-in Edge containment intentionally
returns `503` for provider callbacks; deployment/orphan reconciliation remains
`FIXED_NOT_LIVE` in `docs/OWNER_ACTIONS.md`. A future callback URL requires the
approved profile, exact provider identity and recovery contract.

Historical target shape for a future approved profile (do not configure now):
- Callback URL: `https://brightpath-backend-delta.vercel.app/functions/v1/mpesa-webhook`
- (Or keep Supabase Edge Function URL if using Supabase-hosted webhooks)

## 7. Flutter Transport Trust

Do not add certificate callbacks or pins when changing the API domain. Every
build uses normal platform TLS, and `API_BASE_URL` rejects a non-HTTPS endpoint.
Validate the new domain's public chain, hostname, expiry and rotation on real
supported devices, then run `node scripts/check-flutter-transport-trust.mjs`.
Optional pinning has no activation path until a separately accepted mobile
transport-trust ADR proves rotation and old/offline-client recovery.

## 8. Verification

After DNS propagation:
```bash
./scripts/verify-deployment.sh https://brightpath-backend-delta.vercel.app
curl -s https://bright-path-ten.vercel.app | head -1
curl -s https://marketing-plum-sigma.vercel.app | head -1
```
