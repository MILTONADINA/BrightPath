# BrightPath Launch Readiness — 2026-05-29

Source: 10-dimension evidence-based audit (backend, portal, marketing, Flutter,
DB/RLS, security, payments, compliance, observability/CI-CD, UX/a11y/i18n/perf)
+ fixes applied the same day. This is a decision document.

## Verdict: 🟡 GO-WITH-CONDITIONS

The codebase is launch-ready. **The only hard blockers remaining are EXTERNAL**
— live payment-provider onboarding. Every in-code blocker found by the audit has
been fixed and verified. Nothing in the code blocks a launch; what blocks
*transacting money* is provider credentials you must obtain.

---

## ✅ Fixed during this pass (committed + applied to prod)

- **Signup RPC public exposure (was a blocker).** The 4 signup `SECURITY DEFINER`
  functions were callable by `anon`/`authenticated` via `/rest/v1/rpc` (advisor
  0028/0029, 8 WARN). Only the backend (postgres owner) calls them, so EXECUTE
  revoked from PUBLIC/anon/authenticated. Migration
  `20260529194000_harden_signup_rpc_revoke_public_execute.sql`.
- **`login_attempts` spoofable insert (was high).** Policy was `WITH CHECK (true)`
  (advisor 0024). Only the backend writes these (postgres, `rolbypassrls=true`),
  so client inserts locked to deny-all. Migration
  `20260529194500_harden_login_attempts_insert_policy.sql`.
- **Supabase security advisor: 9 WARN → 0 WARN** (verified). Remaining 4 are
  benign INFO for intentional deny-all tables (`_prisma_migrations`,
  `idempotency_keys`, `job_queue`, `rate_limit`).

## 🔎 Audit findings corrected on verification

- **"Stale Render payment callback URLs" was NOT a real blocker.** Those URLs live
  in `apps/portal/src/lib/payments/processors/*` — **legacy/dead client-side code**
  the live UI does not use. The real payment UI calls the secure
  `initiate-*-payment` **edge functions** (`MpesaSubscriptionPaymentDialog.tsx`,
  `edgeFunctionService.ts`, `useInitiateMpesaPayment`). Action: delete the dead
  `lib/payments/processors/` + unused `gateways/flutterwave|paystack-gateway.ts`
  (they would also expose `VITE_*_SECRET` in the bundle if ever configured). Low
  priority, not a blocker.
- **"Committed secrets in `backend/.env`" was a false positive** — the file is
  gitignored and absent from git history.

---

## 🚫 Hard blockers remaining — ALL EXTERNAL (your action)

1. **Live payment credentials.** M-Pesa (Safaricom Daraja), Airtel Money, MTN MoMo,
   Stripe production keys are absent → `financial-mpesa.service.ts` runs in
   `{simulation:true}` mode (schools see "success", no money moves). Obtain from
   each provider; set in Supabase function secrets + Vercel backend env; verify
   with the `test-mpesa-connection`/`test-stripe-connection` edge functions.
2. **Webhook secrets.** Set `STRIPE_WEBHOOK_SECRET`, `AIRTEL_WEBHOOK_SECRET`,
   `MTN_WEBHOOK_SECRET` in Supabase secrets — otherwise callbacks are rejected
   (stripe-webhook) / 503 (airtel/mtn-webhook) and payments never reconcile. Also
   confirm the `*-webhook` edge functions are set to `verify_jwt = false` (a
   provider callback carries no Supabase JWT) and rely on signature verification.

> Until 1 & 2 are done, the platform cannot process a real payment. Everything
> else works.

---

## ✅ GA-tier hardening — DONE (2026-05-29, commit f511c76b)
All five GA-tier in-code items are now implemented, verified (backend 113
security tests, backend+portal tsc clean, advisor 0 WARN), and deployed:

- **MFA backup codes** — `mfa_backup_codes` table (deny-all RLS, backend-only);
  10 single-use SHA-256 codes persisted + returned once on enable, accepted as a
  TOTP fallback in verify (atomic single-use), regenerate endpoint. Lockout risk
  closed.
- **Flutterwave/Paystack** — DECIDED: hidden as "Coming soon" (no backend edge fn
  to process them) + dead client gateway/tab/schema code deleted (−2,250 LOC).
  Live M-Pesa/Airtel/MTN/Stripe unaffected.
- **GDPR consent + self-service** — required Privacy/Terms acceptance at signup
  → append-only, version-tracked `user_consents` table (owner-scoped RLS, GDPR
  Art. 7 audit); `PrivacySettingsPage` with consent history/withdrawal + user
  self-service data export + account deletion. Also fixed a pre-existing bug
  (admin `gdpr-delete-data` always 400 — missing `confirmDelete`).
- **CSP** — verified `script-src` already hardened (no `unsafe-inline`/`eval`);
  `style-src 'unsafe-inline'` documented (`CSP_NOTES.md`) as unavoidable for a
  static MUI/Vite SPA without an SSR/nonce rearchitecture — not a launch blocker.
- **Flutter i18n + a11y** — Hausa/Yoruba/Amharic locales wired (gen-l10n passes;
  English placeholders pending pro translation), Arabic RTL `Directionality`,
  `Semantics`/tooltips on login for TalkBack, RTL test passes.

Residuals (post-launch or external): pro translations for ha/yo/am (external);
a11y `Semantics` sweep across remaining screens; automated GDPR purge job (the
30-day erasure window currently flags, doesn't auto-purge); `user_consents`
tenant_id backfill for signup rows; regenerate `types.ts` to drop the temporary
typed cast in `userConsents.ts`.

## 📋 Post-launch / medium
Payment ops (Test-Connection button + Sandbox/Live badge, 429 cooldown UX, webhook_logs admin page, daily reconciliation cron, Sentry in mpesa-webhook) · fix `post-deploy-smoke.yml` staging==prod URL · Sentry→Slack/PagerDuty alerts + external uptime monitor + Lighthouse-CI gate · automated data-retention jobs · parental-consent workflow for minors · delete dead `lib/payments/processors` + Zoom/Teams unused mutations · de-dupe `/admin/departments` vs `/departments` · confirm Supabase schema vs Prisma (only 3 repo migrations).

## ❓ External / human gates
Payment provider onboarding (blockers 1–2) · set live Vercel + Sentry env vars (`SENTRY_DSN`, `VITE_SENTRY_DSN`, `CRON_SECRET`, `VITE_*_CALLBACK_URL`) · confirm Supabase Auth failed-login throttling + encryption-at-rest (dashboard) · app-store listings (Apple/Google, miltonadina@gmail.com) + privacy/data-collection declarations · Hausa/Yoruba/Amharic translators · Galaxy A03 (2GB/3G) + TalkBack + Arabic-RTL device testing · DPO appointment + Kenya/Nigeria DPA registration + cross-border data-transfer docs (data in us-west-2).

---

## ✅ Verified strong (do not re-litigate)
Backend (live on Vercel, **99.75% cov / 9,102 tests**, Helmet, 3-tier rate-limit, idempotency, 151 DTOs, CORS verified, Git CD working) · Portal (**0 crashes / 331 routes**, auth-loop fixed, typecheck deploy-gate, 3-layer RBAC) · Marketing (serves correctly, SEO, POPIA/NDPR/Kenya-DPA legal pages) · Flutter (Vercel-pointed, offline-first + sync queue, forced-update, signing configured) · Observability (Sentry both surfaces, structured logging, 24 CI workflows) · Tenant isolation (1,048 RLS policies, `search_path=''` on definer fns) · **Supabase security advisor 0 WARN**.
