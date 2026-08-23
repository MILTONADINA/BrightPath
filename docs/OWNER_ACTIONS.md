# Owner Actions — the work only Milton can do

Everything here is **measured**, not asserted: migration state comes from
`supabase_migrations.schema_migrations` in the live project, edge-function state
from the deployed `updated_at` compared with each function's last commit, and CI
state from the GitHub Actions API. Regenerate the counts before trusting them —
a stale backlog doc is how "nothing is pending" survived 43 migrations.

Measured on **2026-08-20** against project `goyccjlekcczyyjipcqx` (BrightpathDB).

---

## 1. GitHub Actions is blocked on billing — this blocks everything else

Every workflow run fails at startup in 3–6 seconds with **0 steps**:

> The job was not started because recent account payments have failed or your
> spending limit needs to be increased. Please check the 'Billing & plans'
> section in your settings

Most recent confirmation: run `32015047845`, 2026-08-17.

This is not a code failure, and it hides real ones — the Android build defect
fixed in `7b09c827b` had never once reached Gradle, so nothing could report it.
Until billing is restored, **a green board proves nothing**, because the board
is not running. Verification currently happens locally: the canonical Docker
receipt, `scripts/ci-local-gates.sh` (31 gates), and the per-surface suites.

**Action:** settle the account / raise the spending limit, then re-run the
workflows on the current branch and read the results properly.

---

## 2. Restrict the Android Firebase API key

`apps/flutter/android/app/google-services.json` is now tracked (`7b09c827b`),
which is correct — it is compiled into every APK, so source secrecy buys
nothing. But the real boundary must actually be in place.

**Action:** Google Cloud Console → APIs & Services → Credentials → the Android
key for project `brghtpath-e1f46` → restrict to application
`school.brightpath.brightpath` with the release signing SHA-1, and restrict the
API list to only the Firebase APIs the app uses.

---

## 3. iOS push notifications are inert

`apps/flutter/ios/Runner/GoogleService-Info.plist` does not exist anywhere in
the repo. `Firebase.initializeApp()` takes no `options:`, so it reads that file;
init fails, is caught and logged by design, and **every push to an iOS user is
silently dropped**. Full steps — including the APNs `.p8` upload, which is
required even once the plist exists — are in
[NATIVE_LAUNCH_PENDING.md](NATIVE_LAUNCH_PENDING.md).

---

## 4. 46 migrations are committed but not applied

Applied ledger head: `20260726140338`. Everything after it is pending.

### R103 security cutover (new replacement, not yet applied)

The previously rejected R103 files remain absent. Their forward-only
replacement is now `20260822010000_r122_org_scope_and_grade_release_claims.sql`
followed by `20260822132000_enforce_postgrest_privilege_boundaries.sql`.

Before `supabase db push`, follow the exact ambiguity query and all-nine
precondition matrix in
[OWNER_PENDING_MIGRATIONS.md](OWNER_PENDING_MIGRATIONS.md). Deploy the current
`gdpr-delete-data`, `gdpr-export-data`, `generate-pdf-report`,
`webauthn-register`, and `webauthn-verify` functions first; otherwise the
currently deployed caller-bound versions would lose their PostgREST reads at
the ACL cutover. Do not apply either replacement migration by hand or out of
queue. The code is closed; production remains open until this owner action and
the post-apply smoke checks complete.

These are not cosmetic. They include atomic mobile-money settlement, Stripe
refund/dispute lifecycle, over-credit prevention on late receipts, race-proof
delete guards, medical-record encryption envelopes, and several contract
reconciliations that Prisma already assumes. Until they are applied, the
database and `schema.prisma` disagree, and the code is written against
`schema.prisma`.

Review the diff for the guarded ones before applying — the R103 RLS pair in
[OWNER_PENDING_MIGRATIONS.md](OWNER_PENDING_MIGRATIONS.md) was rejected for
good reasons, and that judgement still stands.


- `20260726150000_add_missing_fk_covering_indexes.sql`  
  Add covering indexes for five foreign keys the Supabase performance advisor
- `20260726160000_reconcile_client_message_id_index_and_type.sql`  
  Reconcile conversation_messages.client_message_id with schema.prisma.
- `20260726170000_invoices_balance_default_and_backfill.sql`  
  invoices.balance is NULL on every row, which silently suppresses fee reminders.
- `20260728080000_reconcile_tenant_admin_settings_migration_history.sql`  
  Reconcile the second half of the former 20260611010000 version collision.
- `20260728081000_add_missing_created_at_columns.sql`  
  Restore columns that Prisma projects on every unqualified read/write.
- `20260728082000_restore_grades_generated_percentage.sql`  
  Restore the generated-column contract from the canonical Prisma baseline.
- `20260728083000_restrict_sensitive_platform_table_reads.sql`  
  Sensitive platform configuration and financial KPIs must not be readable
- `20260728084000_restore_school_id_until_contract_cutover.sql`  
  Keep the database compatible with the deployed Prisma contract until the
- `20260731010000_reconcile_file_and_tenant_settings_contracts.sql`  
  Forward-only repair for the R95 migration-history rename.
- `20260731090000_atomic_mobile_money_settlement.sql`  
  Settle MTN/Airtel fee and owner-subscription payments atomically.
- `20260731202700_widen_client_message_id_to_api_contract.sql`  
  Match the persisted offline/idempotency key to the published API contract.
- `20260731202800_reconcile_kitchen_inventory_stock_threshold.sql`  
  Reconcile the two historical kitchen_inventory definitions.
- `20260731203000_preserve_late_mobile_money_receipts.sql`  
  Preserve provider-confirmed cash when its linked invoice is no longer payable.
- `20260731203100_finalize_clean_replay_history_bridge.sql`  
  Remove the transient objects installed by the forward-only clean-replay
- `20260801010000_enforce_payment_and_tenant_security_contracts.sql`  
  Reconcile three database contracts already declared by Prisma:
- `20260803081500_prevent_late_fee_overcredit.sql`  
  Prevent a delayed MTN/Airtel fee receipt from over-crediting an invoice.
- `20260814120000_atomic_stripe_financial_lifecycle.sql`  
  Atomically apply Stripe refunds, failed-refund restorations, and disputes to
- `20260814193500_one_pending_subscription_collection_per_invoice.sql`  
  A provider reference identifies one attempt, not the invoice collection slot.
- `20260814220000_atomic_stripe_subscription_lifecycle.sql`  
  Serialize Stripe subscription reservation, settlement, and refund coverage on
- `20260814233500_enforce_assessment_grade_max_marks.sql`  
  A grade and an assessment cap are a cross-table invariant. Application
- `20260816120000_w006_race_proof_delete_guards.sql`  
  W006: make financial/academic dependents the final, race-proof delete guard.
- `20260816121000_w006_mess_bill_invariants.sql`  
  Preserve paid value while repairing any pre-existing overpaid rows.
- `20260817001000_w006_live_student_profile_uniqueness.sql`  
  One live student identity per linked profile and tenant. Soft-deleted history
- `20260817010000_nullable_contract_override_staff_actor.sql`  
  A platform administrator is not necessarily a staff member of the customer
- `20260817011000_file_upload_path_claims.sql`  
  Preserve an administrator's delete when the historical resurrection bug has
- `20260817011500_close_department_postgrest_bypass.sql`  
  Business writes are canonical through NestJS. The historical blanket grant
- `20260817012000_enforce_lab_maintenance_tenant.sql`  
  Preserve corrupt legacy rows for operator review without leaving either
- `20260817012200_session_bound_reauth_proofs.sql`  
  
- `20260817012500_user_session_token_uniqueness.sql`  
  Collapse historical races before installing the natural key. If any copy is
- `20260817013000_schedule_principal_transfers.sql`  
  Legacy requests did not identify a school. Backfill only when the source
- `20260817014000_durable_dunning_dispatches.sql`  
  No client policy: only the backend service role owns lifecycle dispatches.
- `20260817015000_subscription_invoice_plan_identity.sql`  
  Recover the formerly JSON-only identity where it is a valid UUID. Historical
- `20260817016000_version_mfa_factors.sql`  
  
- `20260817020000_w008_activity_session_attendance.sql`  
  W008: keep lifecycle state independent from outcomes and persist the
- `20260817021000_w008_hod_authority_and_scoping.sql`  
  W008: make subject ownership, delegation identity and department
- `20260817022000_w008_lock_error_logs.sql`  
  error_logs contains stack traces, URLs, user ids and diagnostic context.
- `20260817023000_w008_one_open_hod_per_department.sql`  
  Prefer the assignment matching the department pointer, then the newest row,
- `20260817024000_w008_unique_open_principal_transfers.sql`  
  Serialize owner double-submits at the database boundary. A principal can
- `20260817025000_w008_single_integration_setting.sql`  
  One authoritative Email row and one authoritative SSO row per tenant.
- `20260817030000_w011_rubric_score_uniqueness.sql`  
  W011: one score per submission criterion. Collapse historical duplicates
- `20260817031000_w011_bed_allocation_invariants.sql`  
  W011: retain vacated history while allowing a bed/student to be allocated
- `20260817032000_w011_medical_encryption_envelopes.sql`  
  W011: every medical fact is stored in a typed, authenticated application


---

## 5. 57 of 68 edge functions are running stale code

Deployed on **2026-07-13**; their sources have changed since. A merged edge fix
is **not live** until `supabase functions deploy` runs — so every security and
money fix made to these since mid-July is sitting in git, not in production.
That includes every payment webhook (`mpesa`, `mtn`, `airtel`, `stripe`),
`gdpr-delete-data`, and all four WebAuthn functions.


```
supabase functions deploy \
  accept-invitation \
  ai-generate-homework \
  ai-suggest-message \
  ai-translate \
  airtel-webhook \
  bulk-create-users \
  bulk-import-execute \
  bulk-import-validate \
  cleanup-test-users \
  compute-usage-snapshot \
  connect-bank-account-oauth \
  create-bulk-invitations \
  create-invitation \
  create-stripe-payment-intent \
  download-submissions \
  gdpr-delete-data \
  gdpr-export-data \
  generate-pdf-report \
  generate-receipt-pdf \
  generate-report-card \
  generate-student-report \
  generate-subscription-invoice \
  generate-subscription-invoice-pdf \
  get-attendance-report \
  get-class-performance \
  get-integration-credentials \
  handle-principal-transfer \
  initiate-airtel-payment \
  initiate-mpesa-payment \
  initiate-mtn-payment \
  mpesa-webhook \
  mtn-webhook \
  onboarding-group \
  onboarding-standalone \
  process-fee-reminders \
  process-notifications \
  send-email \
  send-email-otp \
  send-email-ses \
  send-invitation-email \
  send-invitation-sms \
  send-invitation-whatsapp \
  send-payment-reminder \
  send-resume-email \
  send-sms \
  send-verification-email \
  send-whatsapp \
  store-integration-credentials \
  stripe-webhook \
  sync-bank-account \
  test-whatsapp-connection \
  verify-email-otp \
  webauthn-authenticate \
  webauthn-register \
  webauthn-verify \
  webauthn-verify-auth \
  whatsapp-webhook
```

| function | code last changed |
|---|---|
| `accept-invitation` | 2026-07-31 |
| `ai-generate-homework` | 2026-07-31 |
| `ai-suggest-message` | 2026-07-31 |
| `ai-translate` | 2026-07-31 |
| `airtel-webhook` | 2026-08-14 |
| `bulk-create-users` | 2026-08-17 |
| `bulk-import-execute` | 2026-08-17 |
| `bulk-import-validate` | 2026-08-10 |
| `cleanup-test-users` | 2026-07-31 |
| `compute-usage-snapshot` | 2026-07-31 |
| `connect-bank-account-oauth` | 2026-07-31 |
| `create-bulk-invitations` | 2026-08-10 |
| `create-invitation` | 2026-07-31 |
| `create-stripe-payment-intent` | 2026-08-14 |
| `download-submissions` | 2026-08-17 |
| `gdpr-delete-data` | 2026-08-17 |
| `gdpr-export-data` | 2026-08-14 |
| `generate-pdf-report` | 2026-08-17 |
| `generate-receipt-pdf` | 2026-08-17 |
| `generate-report-card` | 2026-08-17 |
| `generate-student-report` | 2026-08-10 |
| `generate-subscription-invoice` | 2026-07-31 |
| `generate-subscription-invoice-pdf` | 2026-08-10 |
| `get-attendance-report` | 2026-08-17 |
| `get-class-performance` | 2026-08-14 |
| `get-integration-credentials` | 2026-08-17 |
| `handle-principal-transfer` | 2026-07-31 |
| `initiate-airtel-payment` | 2026-08-17 |
| `initiate-mpesa-payment` | 2026-08-17 |
| `initiate-mtn-payment` | 2026-08-17 |
| `mpesa-webhook` | 2026-08-14 |
| `mtn-webhook` | 2026-08-14 |
| `onboarding-group` | 2026-08-14 |
| `onboarding-standalone` | 2026-08-17 |
| `process-fee-reminders` | 2026-08-14 |
| `process-notifications` | 2026-08-14 |
| `send-email` | 2026-08-10 |
| `send-email-otp` | 2026-08-14 |
| `send-email-ses` | 2026-08-10 |
| `send-invitation-email` | 2026-08-14 |
| `send-invitation-sms` | 2026-08-10 |
| `send-invitation-whatsapp` | 2026-08-10 |
| `send-payment-reminder` | 2026-08-17 |
| `send-resume-email` | 2026-08-10 |
| `send-sms` | 2026-08-10 |
| `send-verification-email` | 2026-08-17 |
| `send-whatsapp` | 2026-08-10 |
| `store-integration-credentials` | 2026-08-17 |
| `stripe-webhook` | 2026-08-14 |
| `sync-bank-account` | 2026-07-31 |
| `test-whatsapp-connection` | 2026-07-31 |
| `verify-email-otp` | 2026-08-14 |
| `webauthn-authenticate` | 2026-07-26 |
| `webauthn-register` | 2026-07-27 |
| `webauthn-verify` | 2026-07-31 |
| `webauthn-verify-auth` | 2026-07-31 |
| `whatsapp-webhook` | 2026-08-17 |

---

## 5b. Turn the API-probing e2e security checks back on

`apps/portal/e2e/security.spec.ts` probes the API for auth-bypass and
tenant-isolation. Nothing in CI serves that API, so every probe takes
`require-api.ts`'s honest "NOT VERIFIED" path and skips.

Starting the backend inside the e2e job was tried and reverted: booting it needs
`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
`SUPABASE_JWT_SECRET`, `ENCRYPTION_KEY` and `FRONTEND_URL` — the Joi gate at
`app.module.ts:113` rejects the process before Nest starts — and this repository
has **zero** Actions secrets configured (`gh api repos/:owner/:repo/actions/variables`
and the workflows contain no `secrets.*` references). That left a required gate
that could never go green, which is worse than a visible skip.

**Action:** add those six as repository secrets, then re-add to the `e2e` job in
`.github/workflows/ci-comprehensive.yml` a step that builds and starts the
backend with them, and set `E2E_REQUIRE_API: 'true'` on the test step so an
unreachable API fails instead of skipping. Both halves go back together — the
flag without a served API just blocks every merge.

---

## 6. Still open by decision, not by oversight

- **PostgREST blanket grant** (`20260420140000_grant_postgrest_access.sql:43`) —
  any authenticated tenant member can write every public table directly,
  bypassing all NestJS RBAC. A rewrite was attempted, independently reviewed,
  found unsafe (14 findings, 5 critical) and reverted. It needs the nine
  preconditions in [OWNER_PENDING_MIGRATIONS.md](OWNER_PENDING_MIGRATIONS.md).
- **Global `is_org_admin()`** (`20260207000008:28`) — an admin of one
  organization can administer another where they are only a member. The
  org-scoped replacement rejects legacy owners whose `user_roles` rows have no
  `organization_id`, so it needs a backfill first.
