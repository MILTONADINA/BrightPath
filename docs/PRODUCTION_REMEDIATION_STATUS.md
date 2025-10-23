# Production Remediation Status

## Phase 0: Foundation ✅ COMPLETE
- [x] Secrets manifest created (`docs/secrets-manifest.md`)
- [x] CI/CD workflows (7 workflows in `.github/workflows/`)
  - [x] 01-setup.yml (install, typecheck)
  - [x] 02-lint.yml (ESLint, console.log check, secret scan)
  - [x] 03-test.yml (unit tests with coverage)
  - [x] 04-security.yml (npm audit, vulnerability scan)
  - [x] 05-a11y.yml (accessibility checks)
  - [x] 06-performance.yml (Lighthouse CI, bundle analysis)
  - [x] 07-build.yml (production build verification)

## Phase 1: CRITICAL Items (In Progress)

### ✅ CRITICAL-001: Stripe Webhook Signature Verification
- [x] Implemented signature verification using Stripe SDK
- [x] Added idempotency via `stripe_webhook_events` table
- [x] Returns 401 for invalid/missing signatures
- [x] Returns 503 when secret not configured
- [x] PII-safe logging (event ID/type only)
- [x] Tests created (`src/tests/webhooks/stripe-webhook.test.ts`)
- [x] Evidence doc (`docs/evidence/payments/stripe-webhook-verification.md`)
- [ ] **TODO**: Configure STRIPE_WEBHOOK_SECRET in production
- [ ] **TODO**: Manual Stripe CLI testing

### 🔄 CRITICAL-002: verify_jwt=false Functions (Next)
- [ ] Audit all functions with verify_jwt=false
- [ ] Implement HMAC signature verification
- [ ] Update config.toml with auth method inventory
- [ ] Tests for each function

### 🔄 CRITICAL-003: Bulk Import Pipeline (Next)
- [ ] Dry-run validation with row-level errors
- [ ] Idempotent commit with chunking
- [ ] Errors-only CSV download
- [ ] Re-enable dedup rules
- [ ] Concurrency control

## Phase 2: HIGH Items (Pending)
- [ ] Rate limiting (bulk/invites/exports/messaging)
- [ ] OneRoster mapping completion
- [ ] FERPA/GDPR documentation
- [ ] RLS policy audit & fixes

## Phase 3: MEDIUM Items (Pending)
- [ ] CSP hardening (remove unsafe-*)
- [ ] PII-safe logger adoption everywhere
- [ ] Code splitting + performance budgets
- [ ] Guardian multi-link + consent

## Next Steps
1. Review and approve Stripe webhook changes
2. Configure STRIPE_WEBHOOK_SECRET in Supabase
3. Run manual Stripe CLI tests
4. Continue with CRITICAL-002 (verify_jwt audit)
