# BrightPath — Domain Configuration Guide

> Execute this guide when custom domains are purchased.
> Estimated time: 30 minutes (DNS propagation may take up to 24 hours).

---

## 1. brightpath.school → Marketing Site (Vercel)

1. Vercel Dashboard → Marketing project → Settings → Domains
2. Add `brightpath.school`
3. DNS: Add CNAME record:
   - Host: `@` (or root)
   - Value: `cname.vercel-dns.com`
   - OR A record: `76.76.21.21`
4. Add `www.brightpath.school` → redirect to `brightpath.school`

## 2. app.brightpath.school → Portal (Vercel)

1. Vercel Dashboard → Portal project → Settings → Domains
2. Add `app.brightpath.school`
3. DNS: Add CNAME record:
   - Host: `app`
   - Value: `cname.vercel-dns.com`
4. Update Vercel env var:
   - `VITE_API_BASE_URL` = `https://api.brightpath.school`
5. Redeploy portal

## 3. api.brightpath.school → Backend (Render)

1. Render Dashboard → brightpath-api → Settings → Custom Domains
2. Add `api.brightpath.school`
3. DNS: Add CNAME record:
   - Host: `api`
   - Value: `brightpath-1-8lx7.onrender.com`
4. Update Render env vars:
   - `FRONTEND_URL` = `https://app.brightpath.school`
5. Redeploy backend

## 4. Update CORS

After all domains are live:
- Backend `FRONTEND_URL` → `https://app.brightpath.school`
- Portal CSP `connect-src` → add `https://api.brightpath.school`
- Portal `VITE_API_URL` → `https://api.brightpath.school/api/v1`

## 5. Flutter App Update

Rebuild with new dart-defines:
```bash
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://api.brightpath.school/api/v1
```
Submit updated AAB to Play Store.

## 6. M-Pesa Callback URL

Update in Safaricom Daraja portal:
- Callback URL: `https://api.brightpath.school/functions/v1/mpesa-webhook`
- (Or keep Supabase Edge Function URL if using Supabase-hosted webhooks)

## 7. Certificate Pinning

Update SHA-256 pins in `apps/flutter/lib/core/security/certificate_pinner.dart`
for the new `api.brightpath.school` domain certificate.

## 8. Verification

After DNS propagation:
```bash
./scripts/verify-deployment.sh https://api.brightpath.school
curl -s https://app.brightpath.school | head -1
curl -s https://brightpath.school | head -1
```
