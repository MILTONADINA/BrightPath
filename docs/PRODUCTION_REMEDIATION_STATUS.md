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

### ✅ CRITICAL-002: verify_jwt=false Functions (Complete)
- [x] Audited all functions with verify_jwt=false
- [x] Created shared HMAC auth utility (`_shared/hmac-auth.ts`)
- [x] Implemented HMAC for process-notifications
- [x] Implemented HMAC for cleanup-expired-data
- [x] Implemented HMAC for send-event-reminders
- [x] Implemented HMAC for cleanup-test-users
- [x] Tests created (`src/tests/webhooks/hmac-auth.test.ts`)
- [x] Inventory doc (`docs/evidence/security/verify-jwt-false-inventory.md`)
- [x] Updated secrets manifest
- [ ] **TODO**: Configure HMAC secrets in production
- [ ] **TODO**: Manual curl testing for each function

### ✅ CRITICAL-003: Bulk Import Pipeline (Complete)
- [x] Database tables for idempotency & concurrency control
- [x] Import lock acquisition/release functions
- [x] Enhanced errors-only CSV with original row data + _ERROR column
- [x] Completed import commit with lock management
- [x] Edge function chunking (500 rows/chunk) with idempotency
- [x] Row-level validation via bulk-import-validate
- [x] Re-enabled dedup rules (students, staff, guardians)
- [x] Tests for import pipeline (`src/tests/import/bulk-import.test.ts`)
- [x] Evidence documentation (`docs/evidence/imports/bulk-import-pipeline.md`)
- [ ] **TODO**: Manual testing with large datasets (1k+ rows)
- [ ] **TODO**: Monitor first production imports

## Phase 2: HIGH Items (In Progress)

### ✅ HIGH-001: Rate Limiting (Complete)
- [x] Bulk import rate limiting (server + client)
- [x] Invitation rate limiting
- [x] Export rate limiting
- [x] Messaging rate limiting
- [x] Rate limit service with fail-open strategy
- [x] Usage recording and stats retrieval
- [x] Tests created (`src/tests/rate-limiting/rate-limit-service.test.ts`)
- [x] Evidence doc (`docs/evidence/rate-limiting/rate-limiting-implementation.md`)
- [ ] **TODO**: Configure rate limit quotas in production entitlements
- [ ] **TODO**: Monitor usage patterns after deployment

### ⏳ HIGH-002: OneRoster Mapping Completion (Pending)
- [ ] Complete OneRoster field mappings
- [ ] Test OneRoster imports
- [ ] Documentation

### ⏳ HIGH-003: FERPA/GDPR Documentation (Pending)
- [ ] FERPA compliance documentation
- [ ] GDPR compliance documentation
- [ ] Data retention policies

### ⏳ HIGH-004: RLS Policy Audit (Pending)
- [ ] Comprehensive RLS policy review
- [ ] Security scan and fixes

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
