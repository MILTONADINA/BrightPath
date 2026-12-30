# F18 referral and sponsor, fourth pass: items 3 and 4 (2026-11-29)

Scope: the two items the CTO cut from pass 3. Everything stays dark: the admission guard answers the single
disabled response and no role holds `aid.decision.record` (FINANCE_ADJUSTMENTS_GRANTS is empty). Nothing is
regenerated: `backend/openapi.json` and the Dart SDK are untouched (CTO batch step).

## Item 3 (low): a wrong sponsor link can be revoked
- Still true on this tree: yes (`aid_award_sponsorships` append-only, no revoke operation, read admits any link).
- Clause: NEW-CLAUSE (id reserved by the CTO). General text: "A correction of a recorded disclosure link MUST be an
  appended revocation fact, never an update or delete of the link, and every read that the link admits MUST exclude
  a revoked link at the next request." Rests on the pass-2 clause for sponsor links and INV-TENANCY-013.
- Migration (NEW file, nothing on origin/dev edited): `supabase/migrations/20261129180000_aid_award_sponsorship_revocations.sql`.
  Table `aid_award_sponsorship_revocations`: tenant, school, `sponsorship_id`, `revoked_by`, `intent_id`,
  `request_digest`, `created_at`; UNIQUE (sponsorship_id) = one revocation per link; UNIQUE (tenant, intent);
  composite FK (sponsorship_id, tenant, school) to the link; RLS with a deny-direct policy; UPDATE/DELETE/TRUNCATE
  refused by `finance_adjustments_reject_mutation`; restore note. The FK needs a scope key on the link table, so the
  file also adds `aid_award_sponsorships_scope_key UNIQUE (id, tenant_id, organization_id)` (the id is already the
  primary key, so no row can violate it). Prisma: new model plus the `revocations` relation and the scope key.
- Reading taken (one line, standing clarification (d)): the task lists a `reason` column but says "exactly like the
  existing referral revocation", which has none (it has `intent_id` and `request_digest`, which durable idempotency
  needs). I mirrored the referral revocation exactly and added no reason column or body field: the wire body is the
  intent id only (`FinanceAdjustmentsIntentOnlyDto`), as for the referral revoke.
- Operation: `aid.award.sponsor_link_revoke`, `POST /api/v1/aid/sponsorships/:id/revoke`, capability
  `aid.decision.record` (the link operation's capability, as the referral revoke uses the referral create's),
  ZERO_OR_ONE, PILOT/DISABLED, registered in `finance-adjustments.catalogue.ts`, in
  `release-catalogue.entries.ts` (as `finance.plan_referral.revoke` is), and in `backend/operation-catalogue.json`
  (rewritten by `scripts/generate-operation-catalogue.mjs`, which the build checks).
- Service `AidAwardSponsorshipsService.revoke`: same pattern as the referral revoke. Unknown, other-school or
  other-tenant link: the not-found answer; already revoked: `FINANCE_STATE_INVALID` "This sponsor link is already
  revoked"; replay (same intent, same body) returns the first answer with `replayed: true`; same intent with another
  body is `FINANCE_INTENT_REUSED`; one audit fact `aid.award.sponsorship_revoked` in the same transaction (a failed
  audit rolls the revocation back). The link row, award amount and credits are untouched.
- Every sponsor read excludes a revoked link: the only reader of `aid_award_sponsorships` is
  `aid-sponsor-credits.service.ts`; its `sponsorships.some` now carries `revocations: { none: {} }`. Sweep: the link
  write's own duplicate check reads the link table to refuse a second link of a pair; it deliberately still counts a
  revoked link, so a revoked pair is not re-linked (the correct sponsor is linked by its own relationship).
- Wire-shape changes (for the CTO's regeneration): one new route `POST /aid/sponsorships/:id/revoke` (body
  `{ intent_id }`, response `FinanceAdjustmentsAidRecordResponseDto` with `record: 'sponsorship'`, `state: 'revoked'`).
  No existing field or status changes. (`state` is a free string in the DTO; the value `revoked` is new.)
- Test first: `backend/src/finance-adjustments/rows/aid-award-sponsorship-revocation.spec.ts` (7 tests); the red run
  before the fix was `Tests:       6 failed, 1 passed, 7 total` (`world.links.revoke is not a function`).
- Mutations (commit body): removing `revocations: { none: {} }` from the read fails the read test; removing the
  already-revoked guard fails the second-revocation test (message assertion; the database unique key would still
  refuse it, with the generic code).

## Item 4 (low): committed database tests for the migrations
- `supabase/migrations/tests/finance_plan_referrals.test.mjs` (7 tests, PGlite, real migration text): mixed-scope
  inserts refused by the composite FKs on both tables (other school, other tenant, unknown parent); one revocation
  per referral; one fact per (tenant, intent) on both tables; purpose check and recipient-differs check; UPDATE and
  DELETE refused on both tables; TRUNCATE refused by each table's own trigger (see below); RLS enabled on each table
  with one deny-direct policy and `anon`/`authenticated` refused.
- `supabase/migrations/tests/aid_award_sponsorship_revocations.test.mjs` (5 tests): the same for the new table
  (composite FK, one revocation per link, intent unique, append-only for the revocation and the link row, RLS).
- Scope note: PostgreSQL refuses TRUNCATE of a referenced table before any trigger runs, and `TRUNCATE ... CASCADE`
  would fire the other table's trigger and hide a missing one, so the referral test drops the referencing foreign
  key in a scratch database to prove each table's own TRUNCATE trigger. Concurrency of racing first writes (two
  connections) is not proven (needs real PostgreSQL); the file headers say so.
- These tests pass on first run because they describe migrations that already exist; the mutation proof is the
  failing evidence. Each test takes `MIGRATIONS_DIR`, so a mutated copy of the migration (in a `mktemp -d`) was run
  without touching a committed file: dropping the one-per-referral key, the one-per-link key, the revocation RLS
  enable, either composite FK, either TRUNCATE trigger and the referral append-only trigger each fails a named test.

## Not run / limits
- The Supabase stack was not started (PGlite only); no migration was applied anywhere.
- The ratchet and the semgrep result are in the final report of the job; see there.
