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
4. Update Vercel env var:
   - `VITE_API_BASE_URL` = `https://brightpath-backend-delta.vercel.app`
5. Redeploy portal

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
- Portal CSP `connect-src` → add `https://brightpath-backend-delta.vercel.app`
- Portal `VITE_API_URL` → `https://brightpath-backend-delta.vercel.app/api/v1`

## 5. Flutter App Update

Rebuild with new dart-defines:
```bash
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://brightpath-backend-delta.vercel.app/api/v1
```
Submit updated AAB to Play Store.

## 6. M-Pesa Callback URL

Update in Safaricom Daraja portal:
- Callback URL: `https://brightpath-backend-delta.vercel.app/functions/v1/mpesa-webhook`
- (Or keep Supabase Edge Function URL if using Supabase-hosted webhooks)

## 7. Certificate Pinning

Update SHA-256 pins in `apps/flutter/lib/core/security/certificate_pinner.dart`
for the new `brightpath-backend-delta.vercel.app` domain certificate.

## 8. Verification

After DNS propagation:
```bash
./scripts/verify-deployment.sh https://brightpath-backend-delta.vercel.app
curl -s https://bright-path-ten.vercel.app | head -1
curl -s https://marketing-plum-sigma.vercel.app | head -1
```
