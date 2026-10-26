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

## 4. Supabase data-plane containment and migration queue — CRITICAL `FIXED_NOT_LIVE`

The last confirmed production ledger head is `20260726140338`. Never copy a
pending count from this document: derive the exact queue and terminal filename
with the command in
[OWNER_PENDING_MIGRATIONS.md](OWNER_PENDING_MIGRATIONS.md). On 2026-09-04 the
working tree contained 63 later migration files and ended at
`20260904220000_emergency_supabase_boundary_containment.sql`; that measurement
becomes stale as soon as another migration lands.

The confirmed live ledger predates
`20260420140000_grant_postgrest_access.sql`'s forward repair. Consequently a
public key or ordinary JWT can still reach the April blanket PostgREST grants;
the no-profile NestJS and Edge guards do not intercept that independent data
plane. Containment requires both the provider settings below and the terminal
emergency migration: SQL removes application-owned grants, browser-applicable
policies and publication entries, while provider controls disable the managed
Data API/GraphQL and Realtime services and make buckets private. SQL alone
cannot revoke provider-owned grants or purge a previously cached public object.
The design preserves Supabase Auth, backend `service_role`, provider Storage
administration and exact backend-issued signed byte capabilities; live
preservation probes remain required. The private-bucket preflight, hostile
escalation fixture, effective postconditions and mutations pass in the local
regression suite. **No production setting,
bucket, policy, publication, grant or migration was changed by that work.**

### Immediate provider quarantine — before any deploy or database push

These controls are reversible provider settings and do not mutate the database
migration ledger. Perform them against the verified BrightPath project, retain
before/after receipts and keep the application release guard closed:

1. In the Supabase Data API integration, turn **Enable Data API** off. This
   stops generated REST and GraphQL endpoints regardless of the currently live
   grants or RLS. Keep it disabled: BrightPath has no approved direct client
   Data API path.
2. In Realtime Settings, set **Enable Realtime service** to **Disabled** and
   verify a new connection is rejected with `403`. Keep it disabled: ADR-003
   uses the NestJS durable event feed.
3. In Auth General Configuration, turn **Allow new users to sign up** and
   **Allow anonymous sign-ins** off. Do not disable existing-user sign-in,
   refresh, recovery or sign-out: those are the permitted Auth-only plane.
   Inventory Auth hooks and enabled providers separately; none may perform an
   unprofiled business effect or create a bypass around disabled signup.
4. Inventory every actual Storage bucket and make every application bucket
   private through the supported Storage API or Dashboard—not by writing
   `storage.buckets` directly. Inventory `storage.objects`/`storage.buckets`
   policies and probe representative historical `/object/public/` URLs. If an
   old sensitive object remains CDN-accessible, contain it through an
   owner-approved delete/path rotation or Supabase Support; do not delete user
   data merely to make a probe green.
5. Reconcile deployed Edge Functions, provider callback destinations, database
   webhooks, Auth hooks, `pg_cron`/`pg_net` jobs and the live Realtime
   publication. Disable every unapproved triggerable effect and retain the
   inventory/negative-probe receipts.

The provider controls are the history-safe emergency action. Do **not** run a
normal `supabase db push`, execute the terminal SQL by hand, use
`--include-all`, or run `supabase migration repair` as a shortcut. The live
ledger is many migrations behind; any of those shortcuts would either apply an
unreviewed queue or make history claim DDL that did not run.

### History-preserving database convergence

After provider quarantine, follow the staging rehearsal, full chronological
queue review, dry-run equality check, production maintenance window and
postconditions in
[OWNER_PENDING_MIGRATIONS.md](OWNER_PENDING_MIGRATIONS.md). The older
`20260822010000_r122_org_scope_and_grade_release_claims.sql` and
`20260822132000_enforce_postgrest_privilege_boundaries.sql` remain intermediate
history; the `20260904220000` finalizer intentionally runs last and removes
their remaining anonymous catalogue and direct message/notification exceptions.
Keep Data API and Realtime disabled throughout so no intermediate migration can
temporarily re-expose a client path.

If any queued migration, live-role ambiguity, bucket preflight, managed-schema
ownership check or terminal postcondition fails, leave the provider quarantine
in place and stop for a reviewed forward repair. Do not repair the ledger or
hand-apply later SQL. This finding remains `FIXED_NOT_LIVE` until exact provider,
ledger, hostile live-probe and Auth/signed-capability preservation receipts are
attached.

These are not cosmetic. They include atomic mobile-money settlement, Stripe
refund/dispute lifecycle, over-credit prevention on late receipts, race-proof
delete guards, medical-record encryption envelopes, and several contract
reconciliations that Prisma already assumes. Until they are applied, the
database and `schema.prisma` disagree, and the code is written against
`schema.prisma`.

Review the diff for the guarded ones before applying — the rejected R103 RLS pair in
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

## 5. Edge-function deployment state

### INV-AUTHZ-028 containment overlay — `FIXED_NOT_LIVE`

The current source tree has 67 independently served `index.ts` entrypoints, and
all 67 now import the shared no-profile containment server. Hosted, missing and
malformed `SUPABASE_URL` values return `503` before the function's CORS, auth,
body, database or provider pipeline; literal loopback is reserved for local
development/test. The behavioral and complete-entrypoint source checks pass.

That changes **no deployed byte**. The live inventory below measured 68 deployed
functions on 2026-08-20 while the current tree has 67; the extra deployed
identity must be found and disabled/deleted rather than silently disappearing
from the source count. Before claiming production containment, the owner must:

1. reconcile the exact live function inventory to the 67 source entrypoints and
   disable/delete every orphan;
2. redeploy every retained entrypoint from the reviewed containment artifact
   (not only the previously stale subset); and
3. retain provider/deployment receipts showing each hosted endpoint returns the
   containment `503` without invoking callback, database or provider work.

Do not exercise a real payment callback to obtain that receipt. Use deployment
identity plus non-effectful requests and provider-side callback disablement/
quarantine evidence. Until those external steps are complete, Edge production
containment and the total runtime envelope remain `OPEN`.

### Measured baseline: 57 of 68 were running stale code

Deployed on **2026-07-13**; their sources have changed since. A merged edge fix
is **not live** until `supabase functions deploy` runs — so every security and
money fix made to these since mid-July is sitting in git, not in production.
That includes every payment webhook (`mpesa`, `mtn`, `airtel`, `stripe`),
`gdpr-delete-data`, and all four WebAuthn functions.

The table below is the historical 57-function stale subset, not a deployment
command or a complete current inventory. Do not deploy from this subset: derive
the exact retained 67-entrypoint set and reconcile the 68th live identity first,
as required by the containment overlay above.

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
`ENCRYPTION_KEY` and `FRONTEND_URL`, plus `SUPABASE_JWT_SECRET` or
`EVENT_FEED_CURSOR_SECRET` (the JWT secret is optional once JWKS verification is
in use) — the Joi gate at
`app.module.ts:113` rejects the process before Nest starts — and this repository
has **zero** Actions secrets configured (`gh api repos/:owner/:repo/actions/variables`
and the workflows contain no `secrets.*` references). That left a required gate
that could never go green, which is worse than a visible skip.

**Action:** add those six as repository secrets, then re-add to the `e2e` job in
`.github/workflows/ci-comprehensive.yml` a step that builds and starts the
backend with them, and set `E2E_REQUIRE_API: 'true'` on the test step so an
unreachable API fails instead of skipping. Both halves go back together — the
flag without a served API just blocks every merge.

**Target rule (INV-SEC-045):** those six secrets must belong to a throwaway test
project or a local stack, never to the production project. The probes send
hostile requests (auth bypass, IDOR, injection) and the journeys sign test
accounts in. `playwright.config.ts` already refuses the live Supabase project
for the portal; the backend step added here must be held to the same rule, so
do not reuse the production `DATABASE_URL`, `SUPABASE_URL` or service-role key.

---

## 6. Still open by decision, not by oversight

- **Supabase client data planes** — repository containment is complete in the
  terminal `20260904220000` migration, but the confirmed production ledger
  predates it and the provider controls have no retained receipt. This is the
  CRITICAL `FIXED_NOT_LIVE` action in section 4, not a design decision to leave
  PostgREST, GraphQL, general Storage or Realtime open.
- **Global `is_org_admin()` legacy state** (`20260207000008:28`) — the queued
  org-scoped replacement rejects ambiguous live `user_roles` rows rather than
  guessing an organization. Run its read-only ambiguity query before the full
  chronological rehearsal/push. The terminal client-data-plane finalizer does
  not authorize skipping that data reconciliation.
