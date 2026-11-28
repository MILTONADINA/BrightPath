# V1 preflight gaps (from the 2026-11-27 re-measure on dev `13e7376540`)

Source: `docs/release/V1_PREFLIGHT_EVIDENCE.md` (MET 0, PARTIAL 38, NOT MET 19,
NOT APPLICABLE 1). One line for every row that is not MET. Each line gives: what
is missing; who can close it; the smallest next action. Closers:
ENG = engineering; REVIEW = an independent reviewer (not the author);
OWNER-DECISION, OWNER-SIGNATURE, OWNER-PURCHASE, OWNER-DEVICE (an attended run on
a real device). Order: section A is engineering work that could be closed today,
then larger engineering work, then independent review, then owner items. A row
shows up once, in the section of its first blocker; its other closers are named
on its line.

## A. Engineering, closable today (no owner input)

Addendum (CTO, 2026-11-27, after the re-measure): G6.4 is fixed in the batch that carries this file (gate [34b] reads `backend vacuous tests: 27 (baseline 27)`); gates [41], [44] and [84] pass on dev; the backend lint figure in G0.3 is the measurement on dev `4a7014fd64`. The evidence table keeps the statuses measured on `13e7376540`; the next re-measure moves them.

- G6.4 (NOT MET) — Gate [34b] is red: `backend vacuous tests: 29 (baseline 27)`. Closer: ENG. Next: diff `sh scripts/portal-vacuous-test-ratchet.sh --list` (backend env from gate [34b]) at HEAD against the same list at a865bac5a6 (the commit that set the baseline to 27), give the 2 new `it()` blocks unconditional assertions, re-run [34b]. Do not raise the baseline.
- G4.4 (PARTIAL) — `ledger-headroom.postgres.integration.spec.ts` is run by no gate (grep empty). Closer: ENG. Next: pin it in `scripts/run-r124-finance-postgres-regression.sh` with a floor of 8, then run the runner once under the Supabase stack lock. Still open after that: the reversal-side lock proof, the currency-violation error code and the BP-FIN-VIEW-001 `net_settled` spec decision (OWNER-DECISION/spec).
- G6.5 (PARTIAL) — `node scripts/sbom.mjs all <dir>` fails here (`npm error code ELSPROBLEMS`, generator exit 254 for backend, portal, marketing). Closer: ENG. Next: decide whether this is the pnpm tree versus `npm ls` in a dirty clone or a real gate [79] defect; re-run on a fresh `pnpm install --frozen-lockfile` clone. Retained provenance and promoted digests then wait on G7.2 (OWNER-DECISION host and artifact).
- G7.3 (PARTIAL) — no real recovery receipt (`docs/ops/recovery-rehearsals/` has only the template). Closer: ENG for local evidence. Next: run `deploy/selfhost/backup/restore-drill.sh` against local synthetic staging with `BP_DRILL_RECEIPT_OUT` set, evaluate it with `scripts/evaluate-recovery-rehearsal.mjs`, and retain the receipt (it stays `realArtifact: false`). The selected-target rehearsal and the RTO/RPO targets are OWNER-DECISION (LB-28, OWNER-OPS-001).
- G3.5 (PARTIAL) — `release-pregate-throttler.guard.ts:62` keys raw `req.ip`; anonymous ceremonies keep a per-address `CEREMONY_THROTTLE` (`web-ceremonies.swagger.ts:45`). Closer: ENG, plus OWNER-DECISION for the approved budget (`abuse-budget.config.ts:50` `approved: false`) and the LB-33/LB-34 measurement. Next: normalize IPv6 to /64 in the pre-gate key, with a mutation-proven spec.
- G4.3 (PARTIAL) — no unique constraint on `revoke_intent_id`. Closer: ENG, plus a spec decision on verbatim replay of rejected outcomes. Next: a new forward migration adding a partial unique index, with a PGlite or real-PG proof. Never edit `20261110124421_21_…sql`.
- G2.1 (PARTIAL) — `check-release-catalogue.mjs` runs in no gate. Also open: 67 unclassified operations and 24 uncatalogued list A rows. Closer: ENG; the reviewed graph is REVIEW. Next: add `node scripts/check-release-catalogue.mjs` to gate [6] with its selftest first (gate [86] rule).
- G5.8 (PARTIAL) — service-worker removal happens only at start-up (`retire-legacy-sw.ts:15`). Closer: ENG, plus OWNER-DECISION for `APPROVED_CUSTODY_POLICY` (null). Next: call `retireLegacyServiceWorker` from the sign-out purge, with a jsdom test that fails without it.
- G5.3 (PARTIAL) — Gates [19] and [21] were not run on dev. Closer: ENG. Next: run both on an unloaded runner and record the result lines. A real-browser legacy-purge run and a signed online-only statement (OWNER-SIGNATURE) stay open.

## B. Engineering, larger or needing an unloaded runner

- G4.7 (PARTIAL) — Gate [73] FAIL: pre-existing set pin (626 vs 264) and findings in 4 migrations; there is no append-only content pin. Closer: ENG (superseding forward migrations, then a reviewed pin refresh). Next: one new forward migration per finding (index, restore note via a superseding object, closed scope class for `auth_mfa_code_receipts`). Gate [17] real-PG then needs a green run on an unloaded host.
- G0.3 (PARTIAL) — Gate [15a] backend lint fails (1,665 errors and 920 warnings on dev `4a7014fd64`, down from 52,462 before the format sweep); Gate [17] real-PG, Gate [26] and the canonical backend/portal receipts are not produced here. Closer: ENG; deployment rehearsal needs OWNER-DECISION (host). Next: run Gate [26] and Gate [17] alone on an unloaded runner; continue the lint split/format plan (`docs/evidence/backend-lint-debt-20261126.md`).
- G6.1 (NOT MET) — no canonical exact-tree battery; [34b], [73] and [15a] are red. Closer: ENG. Next: close G6.4 and G4.7, then `node scripts/canonical-backend-verification.mjs run` and `check`, plus a full `scripts/ci-local-gates.sh` run with a [28b] receipt.
- G2.2 (PARTIAL) — the production build runs no catalogue check and emits no hashed catalogue. Closer: ENG. Next: have `backend/package.json` build (or `verify-build-artifact.js`) regenerate and compare the catalogue and write its digest into `dist/`, with missing/duplicate/orphan mutation proofs.
- G4.1 (PARTIAL) — 297 DEBT ledger entries; no OpenAPI-generated TypeScript client; Gate [26] not re-run. Closer: ENG, plus OWNER-DECISION on a generated TS client. Next: run Gate [26]; then burn down or V1-scope the ledger.
- G3.6 (PARTIAL) — two hand-rolled sanitizers with no review or parser-differential test; keyed sync `:table`/`:id` params validated only in services; 24 uncatalogued rows. Closer: ENG, plus REVIEW, plus OWNER-DECISION on V1 rich text. Next: a DTO for the sync params, with a census spec.
- G4.2 (PARTIAL) — finance cursors are a bare last key (API:132–140 needs endpoint/filter/scope binding); other V1 lists are unproven. Closer: ENG. Next: an HMAC-bound cursor helper for the four finance lists, with wrong-filter/endpoint rejection tests.
- G6.2 (PARTIAL) — 51 mutation proofs cover 129 checker invocations; there is no per-control revert inventory. Closer: ENG. Next: generate the list of the 78 invocations with no mutation proof from `check-gate-mutation-proofs.mjs`, and add proofs gate by gate.
- G6.3 (PARTIAL) — invoice/payment service reads, attendance/grade writes, grant issue/accept and the concurrency/retry/failure/migration/old-client/recovery axes are missing. Closer: ENG. Next: extend `G6.3.two-tenant-sibling-school.spec.ts` to the grade upsert and grant issue paths.
- G3.4 (PARTIAL) — no service-role query-class census and no real-PG non-bypass-role RLS run; non-tenant classes have no review receipt. Closer: ENG plus REVIEW. Next: an RLS denial suite for the V1 tables on the local stack (take the lock).
- G3.3 (PARTIAL) — per-enabled-operation tenant/school/resource/relationship/purpose positive and negative proofs, revocation-between-requests and a Gate [28] receipt are missing. Closer: ENG. Next: a census spec over `RELEASE_CATALOGUE_ENTRIES` asserting the scope predicates per handler.
- G3.2 (PARTIAL) — no proof that BrightPath holds no password/TOTP/backup-secret authority; no enrolled-factor rehearsal. Closer: ENG, plus OWNER-DEVICE for the factor rehearsal. Next: an invariant scan over schema, DTOs and services for secret-bearing columns or endpoints, mutation-proven.
- G3.1 (PARTIAL) — production-mode sign-in/refresh/logout/MFA against a target; HTTP-ingress cookie/CSRF/mixed-credential negatives; `client.ts:90` `persistSession: true` (generated file; change it only through its generator). Closer: ENG; the target run needs OWNER-DECISION (host). Next: a supertest ingress suite for the BFF cookie/CSRF/mixed-credential refusals.
- G2.5 (PARTIAL) — no-tenant-effect proof for 34 public routes, meta-control coverage and HTTP ingress; there is no approved public enumeration. Closer: ENG, plus OWNER-SIGNATURE for the approved enumeration. Next: an effects spec for the token-bound acceptance routes.
- G2.6 (PARTIAL) — fences are proven only with fakes; there is no separate least-privilege reconciliation path; 24 rows uncatalogued. Closer: ENG. Next: a real-PG concurrent restriction-versus-effect test for one V1 effect.
- G5.2 (PARTIAL) — no UI assertion that "saved" needs a server acknowledgement, and no lost-response or tab-loss messaging. Closer: ENG. Next: vitest for attendance commit: no saved state before the 2xx, and an indeterminate state on a network drop.
- G5.4 (PARTIAL) — no version-history list endpoint, no enabled bulk path, no signed school policy, no journey or 50-learner measurement. Closer: ENG, OWNER-SIGNATURE (policy), OWNER-DEVICE (measurement). Next: the version-history read endpoint plus a spec.
- G5.5 (PARTIAL) — server-side and old-client rejection for every disabled operation and revoked scope; non-parent/student modules. Closer: ENG. Next: a spec asserting 404 `RELEASE.OPERATION.DISABLED` for each non-catalogued binding under the production boot source (extend `release-enforce-answers.e2e.spec.ts`).
- G4.5 (PARTIAL) — upload components are compiled but not proven unreachable; no live bucket probes. Closer: ENG, plus OWNER-SIGNATURE for the exclusion. Next: a route-table test showing that no V1 route renders `StudentPhotoUpload`, `UploadMaterialDialog` or `DurableFileUpload`.
- G4.6 (PARTIAL) — no public-asset policy test, no disabled private/generated/read-path test, no signed exclusions. Closer: ENG, plus OWNER-SIGNATURE. Next: a G4.6 spec over the storage signed-URL routes under V1 defaults.
- G8.3 (PARTIAL) — no executable proof that a changed source/control/evidence invalidates the anchor and restarts the phase. Closer: ENG. Next: a unittest in `scripts/masterpiece/` that mutates one bound input and asserts invalidation.
- G8.1 (NOT MET) — the ledger holds 14 BINDING and 25 HYPOTHESIS entries, plus 2 FIXED_NOT_LIVE items. Closer: ENG for adjudication; OWNER for the production migrations. Next: adjudicate the 12 medium HYPOTHESIS entries first.
- G8.2 (PARTIAL) — no Tier A or CODE-CONVERGED receipt; 96 CLOSED entries have no revert proof; no fresh three-pass run. Closer: ENG. Next: extend `docs/evidence/gate66/` proofs to the next batch of CLOSED ids.

## C. Independent review required

- G1.4 (NOT MET) — `independent_review` is null in `BLUEPRINT_RECONCILIATION.md`. Closer: REVIEW. Next: commission a span-bound semantic review receipt.
- G1.7 (PARTIAL) — the BLUEPRINT_RECONCILIATION.json delta (2026-11-08..21) is unreviewed (`ERRATA-2026-11-25.md:18`). Closer: REVIEW, then OWNER-SIGNATURE (R2). Next: a delta review record like `PROFILE_R1_C8_DELTA_REVIEW_20261125.md`.
- G6.6 (NOT MET) — no reviewer receipt bound to the full candidate diff and hash. Closer: REVIEW, after a candidate exists. Next: define the candidate (G0.1).
- G5.1 (NOT MET) — no enabled-screen list; scan GAPs unverified; N/A cells have no approver; no production-mode scenarios. Closer: ENG (list and tests) plus OWNER-SIGNATURE (N/A approvals). Next: give the release route table ENABLED entries derived from the profile.
- G5.6 (NOT MET) — same enabled-screen gap; no manual screen-reader, 200%, RTL, reduced-motion or keyboard passes; contrast and target size unmeasured. Closer: ENG, plus OWNER-DEVICE for the manual passes. Next: after the G5.1 list, add jest-axe coverage per enabled screen.

## D. Owner items (decision, signature, purchase, attended device run)

- G0.2 (NOT MET) — host, topology and artifact/environment set undecided (LB-28, LB-04, OWNER-ARTIFACT-001 OPEN). Closer: OWNER-DECISION. Next: record the host choice (`docs/ops/LAUNCH_PACKET.md` step 1).
- G7.1 (NOT MET) — host plan, function and cron limits, disposable-instance tests. Closer: OWNER-DECISION, then OWNER-PURCHASE, then ENG. Next: same as G0.2.
- G3.7 (NOT MET) — real-ingress header captures and the hostname inventory for HSTS. Closer: OWNER-DECISION (host) and OWNER-PURCHASE (domain), then ENG. Next: register the domain.
- G3.8 (PARTIAL) — TLS rejection on the selected deployment; disposition of the native signals. Closer: OWNER-DECISION (host), then ENG.
- G7.2 (NOT MET) — immutable selected artifact identities and the exclusion of non-shipped surfaces. Closer: OWNER-DECISION (OWNER-ARTIFACT-001), then ENG.
- G7.4 (NOT MET) — SLO and RTO/RPO values, alert drills, named owners (OWNER-OPS-001, LB-26 OPEN). Closer: OWNER-DECISION, then ENG measurement.
- G7.5 (NOT MET) — canary/abort plan and live observation. Closer: OWNER-DECISION plus a deployment.
- G7.7 (NOT MET) — promoted deployment, live receipts, the 2 FIXED_NOT_LIVE production migrations. Closer: OWNER acts (deploy, migrate).
- G3.9 (NOT MET) — counsel-approved legal/data-class matrix, notices, retention/hold, agreements. Closer: OWNER-PURCHASE (counsel) and OWNER-SIGNATURE. Next: send counsel the request for quotation (`LAUNCH_PACKET.md` step 2).
- G2.3 (PARTIAL) — key custody, promotion and revocation ceremonies are not performed; the TRUST-R2 signature was not verifiable in this clone. Closer: OWNER-SIGNATURE / ceremony. Next: verify the ad4df21bda signature against the registered key (GitHub) and record the result.
- G2.4 (NOT MET) — signed candidate manifest. Closer: OWNER-SIGNATURE (R2, keys), plus ENG (manifest builder and negative tests).
- G1.1 (NOT MET) — signed exact outcome/AC packet with thresholds; the amended-profile digest is `To be bound`. Closer: OWNER-SIGNATURE (R2) plus REVIEW.
- G1.3 (NOT MET) — 126 PENDING cells; `reconcile.py --check` gives `CHECK DRIFT`. Closer: ENG (regenerate pinned digests) and OWNER-SIGNATURE (wide-subset receipts).
- G1.2 (PARTIAL) — approved atomic register with per-AC activation/evidence. Closer: OWNER-SIGNATURE plus ENG (mapping check).
- G1.6 (PARTIAL) — signed current vocabulary/scope matrix (PROFILE-R2) and passing separation-of-duty scenarios. Closer: OWNER-SIGNATURE plus ENG.
- G1.5 (PARTIAL) — Vercel-naming examples stay open until the host is chosen; agent, UX and native examples are not reviewed. Closer: OWNER-DECISION, then ENG and REVIEW.
- G0.5 (PARTIAL) — PROFILE-R2 unsigned; no candidate evidence packet. Closer: OWNER-SIGNATURE.
- G0.1 (PARTIAL) — no content-addressed candidate input inventory. Closer: ENG, once a candidate is named (needs G7.2).
- G0.4 (PARTIAL) — no candidate inventory separating pre-existing from candidate changes. Closer: ENG, once a candidate is named.
- G5.7 (NOT MET) — approved portal device/network/time budgets and a measured run on a representative low-end Android phone and network. The ADR-012 emulator record is native and does not count. Closer: OWNER-DECISION (thresholds) plus OWNER-DEVICE.
- G7.6 (NOT APPLICABLE) — nothing to close while native stays out of V1 (D:47). Reopen if native enters the profile.
