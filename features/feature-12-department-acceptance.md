# Feature: Department Acceptance Evidence

**Feature ID:** 12  
**BrightPath feature:** BPA-DEPARTMENT-ACCEPTANCE  
**Branch pattern:** `feature/12-department-acceptance`  
**Status:** Draft  
**Created:** 2026-10-09  
**Input:** Before any specialist department outcome can be admitted, its atomic row must carry an explicit applicability decision and independent adverse-case evidence; a blanket production denial is never accepted as proof that a valid success path works.  
**Graph tasks:** PRODUCT-D1-BPA-DEPARTMENT-ACCEPTANCE (spec) · PRODUCT-D2..D5-BPA-DEPARTMENT-ACCEPTANCE (implementation)  
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-26](feature-26-native-session-custody.md) `PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): graph edges (from `PRODUCT_DEVELOPMENT_TASKS.json` `requires`): [Feature 15 — Durable Process](feature-15-durable-process.md) (PRODUCT-D3-BPA-DURABLE-PROCESS) and [Feature 26 — Native Session Custody](feature-26-native-session-custody.md) (PRODUCT-D3-BPA-NATIVE-SESSION-CUSTODY: audit atomicity and the legal/data-class matrix), plus GRAPH-SETUP and BLUEPRINT-SEMANTICS; informational inputs without a graph edge: [Feature 13 — Department Policy](feature-13-department-policy.md), [Feature 14 — Domain Persistence](feature-14-domain-persistence.md)
**Related:** PRODUCT_SPEC requirement BP-BLUEPRINT-0171-001 (source candidate BP-CAND-0171); BLUEPRINT.md 5.3 "Evidence required before activation"; PLATFORM_INVARIANTS_SPEC (INV-VERIFY clauses); ADR-007; verification battery `docs/audit/VERIFICATION.md`; sibling [Feature 13 — Department Policy](feature-13-department-policy.md)

---

## User Stories

### US-12.1: Require applicability and adverse evidence for each department row
**As a** release reviewer  
**I want** every future department atomic row to carry an explicit applicability row for each global criterion and adverse scope, concurrency, privacy, offline and recovery cases  
**So that** specialist availability is admitted only with independent outcome and recovery evidence, not because a blanket denial passed

**Priority:** P1  
**Independent test:** Feed the acceptance validator a department row that has only a "production is denied" test; it rejects the row and names the missing adverse categories and the missing success-path proof  
**Covers:** `BP-BLUEPRINT-0171-001`  
**Acceptance scenarios:** see US-12.1 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0171-001`): For each future department atomic row the platform MUST require an explicit applicability decision for every global criterion and adverse scope, concurrency, privacy, offline and recovery cases; a blanket production denial MUST NOT count as proof that the valid success path works. Proven by 1 acceptance criterion: `BP-BLUEPRINT-0171-AC-001`.

### Cross-cutting Requirements

- **FR-002** (`BP-BLUEPRINT-0171-001`): The acceptance validator MUST classify every department row as `EVIDENCED`, `APPLICABILITY_PENDING` or `REJECTED` and MUST list each missing evidence category by name; a row with any pending category MUST NOT be admitted to a release profile.
- **FR-003** (`BP-BLUEPRINT-0171-001`): Adverse cases MUST cover, at minimum: wrong tenant, sibling school, wrong resource or relationship, role-title confusion, stale or revoked authority, duplicate or concurrent transition, offline restart or conflict where enabled, sensitive-field disclosure, file/provider/money failure, correction or appeal, retention or deletion, and rehearsed manual recovery (BLUEPRINT.md 5.3).
- **FR-004** (`BP-BLUEPRINT-0171-001`): A success-path proof and an adverse-case proof MUST be separate artifacts; a denial test cannot satisfy the success-path obligation, and vice versa.
- **FR-005** (`BP-BLUEPRINT-0171-001`): The validator MUST receive the implementation author of each row as an input (`DepartmentAtomicRow.implementation_authors`, taken from the commit/receipt identities of the D3/D4 change, never from a free-text field) and MUST mark any evidence item whose author is in that set `NOT_INDEPENDENT`; a row whose only evidence for a category is `NOT_INDEPENDENT` stays `APPLICABILITY_PENDING` for that category.
- **FR-006** (`BP-BLUEPRINT-0171-001`): The required adverse-category list and the verdict rule MUST be owned by one normative clause in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (a `NEW-CLAUSE`, id assigned when written, in the `INV-VERIFY` family) written before or in the same commit as the D2 helper; the helper exports the list as a frozen constant whose JSDoc cites that clause id, and any gate that runs the validator cites the clause (gate [41], no gate without a clause).

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0171-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- This feature specifies the evidence gate, not any department outcome. The first real consumers are the specialist family features ([Feature 3](feature-03-activities.md), [6](feature-06-boarding.md), [7](feature-07-clinical.md), [10](feature-10-counseling.md), [20](feature-20-ict-support.md), [23](feature-23-library.md), [38](feature-38-transport.md)).
- The existing `departments` module (CRUD, delete guards, FK guards, stats) is used as the executable exemplar: its current cross-tenant FK rejection, locked-parent delete and 100-row page-cap tests are adverse seeds that the matrix can reference once mapped.
- The global criteria are the `BP_GLOBAL_AC_001..` columns of `PRODUCT_REQUIREMENT_REGISTER.csv`; the applicability values are `APPLIES`, `NOT_APPLICABLE` (with a receipt) and `PENDING`.
- Independence means the evidence author is not the implementation author (workflow rule: independent evidence).
- This is a development-time gate (CI and review); it adds no runtime behavior for school users.

## Edge Cases

- A row marks a criterion `NOT_APPLICABLE` without a receipt: rejected.
- A row's only evidence is a test that the route returns `404` or `403`: classified `APPLICABILITY_PENDING` because no success path is proven.
- A success-path test exists but no adverse category beyond wrong-tenant: pending for the missing categories, listed by name.
- Evidence is authored by the same actor as the implementation: flagged as not independent.
- Evidence references a test that no longer exists or whose digest changed: the row reverts to pending (stale evidence).
- Two rows share one test: allowed only if the test names both operation ids and each AC.
- A new global criterion is added to the register: every existing row becomes `APPLICABILITY_PENDING` for that criterion until decided.
- The offline category is `NOT_APPLICABLE` only when the release profile is online-only and the receipt cites the profile.

## Success Criteria

- **SC-001**: The validator rejects 100% of a fixture set of deliberately incomplete rows (missing applicability, denial-only evidence, stale digest, self-authored evidence) and accepts the complete fixture.
- **SC-002**: Every rejection names the exact missing category; no generic failure message.
- **SC-003**: Running the validator over the current register produces a deterministic report that is byte-identical across two fresh-process runs.
- **SC-004**: Removing any adverse category from the required list fails at least one anchor (mutation proof).

- **SC-005**: All 1 acceptance criteria owned by the five graph tasks (see Test Coverage Map) are reachable from a passing executable anchor, and a mutation that removes the guarded predicate fails that anchor.

---

## Data Ownership & Isolation

This gate handles specification and test metadata, not school data, but the module it exercises (`departments`) is tenant data, so the same isolation rules apply to the exemplar tests.

| Rule | Requirement |
|------|-------------|
| **Tenant and school** | Exemplar tests must run with two tenants and at least two sibling leaves; one production school never stands in for that evidence (`BP-AUTHORITY-AC-002`). |
| **Authority of the gate** | Only the release-authority lane may mark a category `NOT_APPLICABLE` or an operation `EVIDENCED`; a department head, administrator or role label cannot. |
| **No wildcard** | Evidence rows are keyed by exact `catalogue_operation_id` and requirement id; wildcards and family-level rows are invalid. |
| **Separation** | The author of an implementation task cannot approve its own evidence. |
| **Data** | The validator reads metadata only; it never reads learner, staff or finance rows. |

---

## Key Entities

- **DepartmentAtomicRow**: a future specialist outcome identified by requirement id and `catalogue_operation_id`, with `implementation_authors` (commit/receipt identities of its D3/D4 change) and `target_profile` (the release profile it is proposed for, or none).
- **ApplicabilityRow**: per global criterion decision `APPLIES | NOT_APPLICABLE | PENDING`, with a receipt reference for `NOT_APPLICABLE`.
- **AdverseCaseCategory**: one of the required categories (wrong tenant, sibling school, resource/relationship, role-title confusion, stale or revoked authority, duplicate or concurrent transition, offline restart or conflict, sensitive disclosure, file/provider/money failure, correction or appeal, retention or deletion, manual recovery).
- **EvidenceItem**: `{category, test anchor, digest, author, independence flag, success_or_adverse}`.
- **AcceptanceVerdict**: `EVIDENCED | APPLICABILITY_PENDING | REJECTED` plus the named missing items.

---

## API Requirements

No public HTTP endpoint. The contract is an internal pure function and CI command so that nothing about acceptance is reachable by a school user.

| Surface | Contract |
|---------|----------|
| `assertDepartmentAcceptance(rows: DepartmentAtomicRow[], evidence: EvidenceItem[], register: ApplicabilityRow[]): AcceptanceVerdict[]` in `backend/src/common/graph-department-acceptance-policy-helper.ts` (new file, declared D2 write path) | Deterministic, side-effect free, no network or database access. Incomplete evidence is never an exception: it is returned as a verdict with reason codes. Malformed input (unknown category, duplicate row key, wildcard or family-level id, missing receipt reference field) throws a `DomainException` with a registered `ErrorCode` (`VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT`) and the offending row key, never partial output. |
| CI invocation | A script wrapper prints the verdict table and exits non-zero if any row targeted for admission is not `EVIDENCED`. |
| OpenAPI | Unchanged. If a future operator report is wanted, it is a separate operation with its own AC. |

Idempotency is inherent (pure). Verdict reason codes (returned in `AcceptanceVerdict.reasons`, not thrown) are a closed enum: `MISSING_APPLICABILITY`, `NOT_APPLICABLE_WITHOUT_RECEIPT`, `DENIAL_ONLY_EVIDENCE`, `MISSING_SUCCESS_PATH`, `MISSING_ADVERSE_CATEGORY`, `STALE_EVIDENCE`, `NOT_INDEPENDENT`. Pagination does not apply to the function; any rendered report is capped at 100 rows per page.

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

No portal or native screen. The only human interface is the CI/review report (plain text table) that lists each row, its verdict and the missing categories in plain language. The existing portal departments screen is untouched by this feature. Report states that MUST exist: no rows targeted ("No department row is proposed for admission; nothing to check."), all evidenced, some pending/rejected (one line per missing category), malformed input (one typed error naming the row key; no verdict table printed).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

No database table. The evidence matrix is version-controlled data:

- `PRODUCT_REQUIREMENT_REGISTER.csv` already carries the applicability cells (`BP_GLOBAL_AC_*`); the validator reads it and never writes it.
- Evidence items are recorded in the task evidence directory (content-addressed, retained privately) and referenced by digest; the validator treats a changed digest as stale.
- No migration, no `tenant_id`, no RLS: nothing here stores tenant data.

---

## Security, Privacy & Offline

| Threat | Control |
|--------|---------|
| Evidence laundering (denial-only test accepted as proof) | Separate success-path and adverse categories; `DENIAL_ONLY_EVIDENCE` verdict. |
| Self-approval | Independence flag compares evidence author and implementation author. |
| Stale evidence after code change | Digest binding; any change reverts the row to pending. |
| Silent weakening of the required list | The required categories live in a normative clause; weakening requires editing that clause (INV-VERIFY no-gate-without-clause rule). |
| Leakage through reports | Reports contain ids and category names only. |

**PII**: none. **Audit**: each verdict run records `{commit, register digest, evidence digest, verdict summary}` in the verification log. **Offline**: not applicable (development-time gate); receipt cites that this is not a user-facing journey.

---

## Non-Functional Requirements

| Area | Requirement |
|------|-------------|
| Performance | The validator evaluates the full register (about 790 rows) in under 2 s on a CI runner; memory under 256 MB. |
| Determinism | Output is stable across fresh processes (sorted, no timestamps in the verdict body). |
| Scale | Linear in rows times categories; supports 10x the current register. |
| Availability | Not a runtime service; no RPO/RTO impact. A failed run blocks admission only. |
| Localisation | Messages in English; ids are language-neutral. |
| Accessibility | Text report with plain headings; no color-only meaning. |
| Retention | Evidence and verdicts retained with the run evidence directory per the workflow. |

---

## Observability & Operations

- **Logs**: the CI job prints one structured line per row (`catalogue_operation_id`, verdict, missing categories) without test source text.
- **Metrics**: counts per verdict and per missing category are written to the run summary, to track whether the same category is repeatedly missing.
- **Alerts**: the gate failing on `dev` or `main` for any row with `target_profile` set blocks the `dev` -> `main` promotion PR (required status check; no paging); a row that was `EVIDENCED` and becomes `APPLICABILITY_PENDING` through a stale digest opens a ticket for the release-authority lane within the same CI run.
- **Audit**: verdict history is part of the retained run evidence.
- **Runbook**: "A category was added to the required list" (re-run, expect mass pending); "Evidence digest changed" (re-review).
- **Support tooling**: none; this is an engineering control.

---

## Failure Modes & Recovery

| Failure | Detection | Behaviour | Recovery |
|---------|-----------|-----------|----------|
| Register file missing or unparsable | validator input error | Run fails with a typed error; nothing is admitted | Restore the register from the content-addressed anchor. |
| Evidence digest mismatch | digest compare | Row becomes `APPLICABILITY_PENDING` | Re-run the evidence and re-review. |
| Duplicate evidence items | duplicate key | Deduplicated deterministically | None needed. |
| CI interrupted mid-run | exit status | No partial verdict is trusted | Re-run from a fresh process. |
| Concurrent edits to register and evidence | digest of the pair | Verdict computed against one consistent snapshot | Re-run after merge. |
| Revoked reviewer authority | reviewer identity check | Evidence classified not independent | Re-review by an authorized reviewer. |

---

## Rollout, Migration & Feature Flags

- **Gating**: purely additive CI gate; it runs in report-only mode until the first department row is proposed for a release profile (`target_profile` set), and is blocking from that commit onward for every row with `target_profile` set; switching modes is a reviewed commit that cites the owning clause.
- **Migration**: none (no schema); no backfill.
- **Import**: existing rows start as `APPLICABILITY_PENDING` for every unmet category; no automatic upgrade to `EVIDENCED`.
- **Flag and kill switch**: report-only versus blocking is a CI configuration, changed by a reviewed commit; there is no production flag.
- **Rollback**: revert the CI configuration; the helper has no runtime effect.

---

## Dependencies, Risks & Open Questions

**Upstream/downstream**: consumes [Feature 13](feature-13-department-policy.md) (catalogue input states), schema guarantees from [Feature 14](feature-14-domain-persistence.md) and the release activation state machine from [Feature 15](feature-15-durable-process.md); gates every specialist family feature.

| Risk | Mitigation |
|------|------------|
| Checklist theatre (evidence that names categories but proves nothing) | Evidence must be an executable anchor with a digest and an independent author; mutation proof required. |
| Register churn invalidates many rows | Deterministic report shows exactly which cells moved. |
| Over-fitting to the exemplar `departments` module | The exemplar is a seed; each family supplies its own adverse cases. |

| Open question | Owner | Due |
|---------------|-------|-----|
| Who is the independent reviewer set for evidence (LB-06-K14 treats shared parent sessions as non-independent)? | Product owner | before the first family profile |
| Which categories become `NOT_APPLICABLE` receipt groups for an online-only profile? | Product owner (LB-06-K11 receipt groups) | with the LB-06 subset review |
| OPEN: the owning clause (FR-006) lives in `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, which is not a declared write path of D2-D5; who writes it? | Engineering lead (write-path reconciliation, same item as Blueprint Reconciliation C5) | before D2 starts. Recommended default: the D1 specification change adds the `NEW-CLAUSE` text (D1 already owns specification documents), and D2 cites its id |
| OPEN: does `NOT_INDEPENDENT` compare individual identities only, or also agent sessions sharing a parent (LB-06-K14)? | Product owner | before the first family profile. Recommended default: treat any evidence produced in the same agent session tree or by the same human as the implementation as `NOT_INDEPENDENT` |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **O-12-3** (DECIDED). Who writes the owning NEW-CLAUSE (FR-006) in PLATFORM_INVARIANTS_SPEC.md, which is not a D2-D5 write path? **Decided value:** The D1 specification change of the feature writes the NEW-CLAUSE text, after the STRUCT-CATALOGUE-REBIND adds docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md to that D1 task's write paths (no task can write it today); D2 cites the clause id. The same rule applies to every feature whose spec needs a new or edited invariant clause (for example 73 INV-SEC-023, 79 INV-SEC-002 profile-driven, 97 copy scan): clause in D1 or in the same reviewed change as the fix, never after; until the path is admitted the fix that depends on the clause cannot start. Edits to the clause file serialize through the graph's scope-conflict rule and keep gate [41] and the UNENFORCED ratchet green.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-12-1** (DECIDED). Who is the independent reviewer set and what counts as NOT_INDEPENDENT (12; LB-06-K14)? **Decided value:** Evidence is NOT_INDEPENDENT when produced by the same human as the implementation or within the same agent session tree (including subagents and --resume of the implementing session). The reviewer set is a separate session started from a clean checkout with a different Claude-Session trailer and, where available, a different model, as LB-06-K14 requires.
- **O-12-2** (DECIDED). Which categories become NOT_APPLICABLE receipt groups for an online-only profile? **Decided value:** Those in the approved receipt groups RG-A1, RG-A2 and RG-C1..C6 (plus RG-C7 and RG-B1 for their branches), each PENDING until its owner receipt exists.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Test pyramid for this feature. Every acceptance criterion has at least one executable anchor (see Test Coverage Map and `features/anchors/BPA-DEPARTMENT-ACCEPTANCE.json`); an anchor is re-pointed to an existing test only when that test is shown to prove the criterion.

| Layer | What is proven here | Where | Canonical check |
|-------|--------------------|-------|-----------------|
| Unit | D2 helper: the acceptance validator (verdicts, typed errors, determinism, required-category list); fixtures for incomplete rows; register parser. | D2 policy-helper spec; DTO specs; pure helpers | `pnpm --filter backend test -- <file>` |
| Integration (real PostgreSQL) | The departments service tests are the exemplar adverse seeds executed against real PostgreSQL in the canonical run; the validator itself touches no database. | D3 service specs plus the Docker-backed canonical run | `node scripts/canonical-backend-verification.mjs run` |
| Contract (OpenAPI / generated clients) | No operation is added or changed, so `backend/openapi.json` and the generated projections MUST show a zero diff after export; any diff fails the feature. | `backend/openapi.json`, `packages/shared`, `packages/dart-sdk` | `npm run swagger:export` and the `openapi-freshness` CI gate (expected: no change) |
| End-to-end (Playwright) | Not applicable: development-time gate with no user journey. | `apps/portal/e2e` (only when the operation is enabled in a profile) | `pnpm --filter @brightpath/portal exec playwright test --project=chromium <spec>` |
| Device (Flutter integration) | Not applicable: no native surface. | `apps/flutter/integration_test` | `cd apps/flutter && flutter test integration_test` |
| Load / performance | Validator over the full register under 2 s; two fresh-process runs byte-identical; no k6 load test. | k6 scripts under `k6/` or `load-tests/` | `k6 run <script>`; thresholds frozen from LB-24 measurement |
| Security (authz, IDOR, isolation negatives) | Evidence laundering fixtures (denial-only, stale digest, self-authored, wildcard family-level rows) must be rejected; reports leak ids and category names only. | D5 acceptance spec plus D3/D4 negative cases | canonical backend run; pentest profile on a non-production target only |

**What each implementation anchor must prove (so a D3/D4 anchor cannot be satisfied by an unrelated departments test)**

- D2 (`graph-department-acceptance-policy-helper.spec.ts`): fixture rows for each reason code produce exactly that verdict and reason; the complete fixture is `EVIDENCED`; output is deep-equal across two invocations with shuffled input order.
- D3 (`departments.service.spec.ts`): the departments module is expressed as one exemplar `DepartmentAtomicRow` whose evidence manifest (a typed constant in the spec listing the existing and newly added service-level test titles per category) is passed through `assertDepartmentAcceptance`; with the manifest limited to the legacy tests the verdict is `APPLICABILITY_PENDING` naming at least `sibling school`, `stale or revoked authority` and `duplicate or concurrent transition`; the task adds those service-level adverse tests (two tenants, two sibling leaves, real PostgreSQL in the canonical run) and the verdict for the service-level categories then clears. Removing any one added test from the manifest re-opens exactly its category.
- D4 (`departments.controller.spec.ts`): the same manifest extended with controller-level cases (wrong tenant and unknown id answer the same body, role-title confusion is denied, a denial-only manifest is `DENIAL_ONLY_EVIDENCE`) produces the named verdicts; a manifest with only `403/404` tests is never `EVIDENCED`.
- D5 (`graph-department-acceptance-acceptance.spec.ts`): end-to-end over a register fixture with every reason code plus the complete row; the mutation targets below each fail it.

**Coverage and mutation expectations**

- Mutation targets: remove a required category; let `NOT_APPLICABLE` pass without receipt; accept denial-only evidence; skip the digest check; skip the independence check. Each must fail a named anchor.
- Coverage: touched helper files meet 99/99/99/81.
- Every authorization predicate (tenant, school, resource, relationship, capability) has a negative test that fails when the predicate is removed; a superset test never clears an adverse module on its own.
- Every status-code and error-code branch named in API Requirements has a test; error codes are registered in `ErrorCode` before use.

**Gates that must pass before the feature is reported done**

1. `docker info` shows a live daemon (a dead daemon makes the backend run exit 0 with an empty log); then `node scripts/canonical-backend-verification.mjs run` followed immediately by `... check`. Coverage gate 99/99/99/81 (lines/statements/functions/branches).
2. `bash scripts/ci-local-gates.sh` including the `tsc` gate (ts-jest is transpile-only, so unit tests do not catch deploy-build type errors) and the structural gates (god-file caps: service <= 200 lines, controller <= 150, portal src <= 300, Flutter lib <= 200).
3. OpenAPI freshness: `cd backend && npm run swagger:export`, then regenerate the TypeScript and Dart projections through the pinned scripts and review the whole diff (CI gate `openapi-freshness`).
4. Semgrep invariants ratchet: `bash scripts/semgrep-invariants-ratchet.sh` (finding count may not exceed `.semgrep-baseline`).
5. Portal (when a portal file changes): `pnpm --filter @brightpath/portal test` and the type check of every touched portal file.
6. Specification contract: `python3 -B features/check_specs.py <repo-root> BPA-DEPARTMENT-ACCEPTANCE` exits 0.
7. Mutation proof recorded per guard (revert the guard, watch the anchor fail, restore, watch it pass) and the round entry in `scripts/masterpiece/state.json` carries the `spec_clauses` the feature satisfies.

---

## DevSecOps & Supply Chain

**STRIDE per operation**

| Operation | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|-----------|----------|-----------|-------------|------------------------|-------------------|------------------------|
| Validate acceptance rows | Evidence claimed by a false author: author identity from the commit/receipt, not from a field | Editing evidence after review: digest binding | Reviewer denies review: retained verdict log | Report exposing test source: ids only | Huge register input: bounded parse | Self-approval: independence check |

**OWASP mapping**

- ASVS V1 architecture and V14 configuration for the CI gate; process control only.
- API Top 10: not applicable (no endpoint); API9 inventory management is served indirectly by listing which operations are admitted.

**SAST / DAST / Semgrep**

- No new Semgrep rule; the required-category list is owned by a normative clause so weakening it needs a clause edit (no gate without a clause).
- The helper is pure and has no I/O, which removes the injection surface.

**Secrets, dependencies and release integrity**

- No secret in code, tests, fixtures, logs or OpenAPI examples; test identities are isolated fixtures (INV-SEC rules). Keys and tokens live only in the matching secret store and rotate on the OPS-KEYS-001 cadence; this feature adds no new secret class unless stated in the feature-specific bullets above.
- No new dependency; the helper uses only the TypeScript standard library.
- SBOM and signed release: the change ships inside the exact artifact set bound by the release manifest (ADR-007); it adds no unsigned artifact, and a disabled operation is absent from the artifact (LB-06-F15).
- Least privilege: backend `service_role` is used only through tenant/school/resource-scoped queries; any new database role or grant is listed in the migration and reviewed; browser code receives no provider token (ADR-005).

---

## Code Quality & Consistency

**Layering**: controller (thin; DTO validation by class-validator, capability guard, idempotency interceptor, throttler) -> service (business rules, explicit tenant+school+resource predicates, transaction) -> helper (pure or query helpers, uncapped files named `*-helper.ts` / `*.helper.ts` / `*-guard.ts`). Errors are thrown as `DomainException` with a registered `ErrorCode` (DOMAIN.CATEGORY.SPECIFIC) and rendered through the shared exception filter; no ad-hoc error shapes.

**Reuse (do not re-implement)**

- `PRODUCT_REQUIREMENT_REGISTER.csv` applicability cells and `scripts/masterpiece` graph tooling for digests; the existing verification log format.
- Existing departments specs (`departments.service.spec.ts`, `departments.controller.spec.ts`) as exemplar adverse seeds.
- `common/errors` (`DomainException`, `ErrorCode`) for typed validator errors.

**Conventions**

- Names follow the sibling modules; files stay under the god-file caps (extract rather than grow); generated files (`apps/portal/src/integrations/supabase/*`, `supabase/config.toml`, generated OpenAPI clients) are never hand-edited.
- Migrations: `YYYYMMDDHHMMSS_description.sql`, RLS on, `tenant_id` on tenant-scoped tables; no schema change outside `supabase/migrations/`.
- Web uses MUI v7 with `sx` or `styled()` only; Flutter (if ever added) uses Material 3/Cupertino; no cross-surface code sharing beyond generated contracts.

**Consistency with sibling features**

- Verdict vocabulary aligns with [Feature 15](feature-15-durable-process.md) release-activation states (`ENABLED`, `DISABLED`) without reusing them.
- Required categories are the same list each family feature cites for its adverse tests ([Feature 10](feature-10-counseling.md), [Feature 16](feature-16-employment-protected-decisions.md)).

---

## UX Content, Design System & Accessibility

There is no end-user interface. The human-facing artifact is the CI/review report, which must be readable in a terminal and in a pull-request comment.

**Design system and information architecture**

- Report layout: one row per operation id with verdict and missing categories; sorted; stable.
- No color-only meaning; verdict words (`EVIDENCED`, `APPLICABILITY_PENDING`, `REJECTED`) are explicit.
- No design-system component involved; no portal or native change.

**Copy and microcopy** (plain language; every error says what happened and what to do next; never blames the user)

| Situation | Copy |
|-----------|------|
| Denial-only evidence | "Rejected: the only evidence is that production denies the route. Add a success-path proof and the missing adverse cases." |
| Missing category | "Pending: no evidence for category `sibling school`. Add an independent test and re-run." |
| Stale evidence | "Pending: the test changed since it was reviewed. Re-review it." |

**Localisation, responsive and low-bandwidth**

- English is the only enabled UI language in the first profile (OWNER-UX-001); strings live in translation keys so that additional locales (including right-to-left Arabic with mirrored layout, Ethiopic and Latin font coverage, plural/number/date formats) are added only with human review (BLUEPRINT.md 12.3). Text expansion of 40% must not clip.
- Not applicable to a CI text report beyond: the report is ASCII/UTF-8 plain text, sorted, and readable in a terminal and in a pull-request comment; no portal route, chunk or service-worker change is made.

**WCAG 2.2 AA verification** (how each is tested)

| Check | How |
|-------|-----|
| Keyboard operability, focus, touch targets, reflow, screen-reader roles | Not applicable: this feature ships no interactive UI (no portal, native or PWA change), so no Vitest/axe/TalkBack evidence is required or claimed. |
| Non-color meaning | D2 test asserts every verdict line carries the verdict word and reason code as text (no ANSI colour required to understand it). |
| Error identification and recovery | D2 test asserts each reason code renders the registered copy below, naming the missing category and the next action. |
| Plain-text readability in a PR comment | D5 test asserts the report is a Markdown table with a header row and no line longer than the table row itself (no wrapped prose inside cells). |

---

## Compliance & Data Governance

- **Data classes and minimisation**: none; the validator reads requirement ids, applicability values and evidence metadata only.
- **Lawful basis and consent**: not applicable (no personal data).
- **Retention and deletion**: verdict reports are retained with the run evidence directory.
- **Subject access and export**: not applicable.
- **Cross-border transfer**: not applicable.
- **Processor obligations**: none beyond repository hosting.
- **Audit trail**: verdict history is part of the verification log.
- **Links**: LB-06 (subset review and receipt groups), LB-08 for the families that will later carry personal data.

---

## Documentation & Support

Updated in the same change set (a feature is not done while any item is stale):

- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`: the clause that owns the required-category list and cites the gate.
- `docs/audit/VERIFICATION.md`: add the validator command to the verification battery.
- `docs/architecture/PREFLIGHT_CHECKLIST.md`: reference the acceptance gate for department phases.
- `backend/openapi.json`: unchanged (no operation); the new `ErrorCode` entry `VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT` is registered in the shared error-code catalogue.
- Release notes entry that states the profile status truthfully (disabled/absent versus enabled) and never claims capability the profile does not enable.

---

## Blueprint Reconciliation

BLUEPRINT.md 5.3 states: each accepted family must have a requirement-to-recovery traceability chain and an explicit applicability row for every global criterion, with independent evidence for a listed set of adverse cases; until then every route, navigation item, SDK operation, sync type, job, export and provider effect must be unavailable and not advertised, and "blanket release containment" is not future per-operation enforcement. `BP-BLUEPRINT-0171-001` is the control prerequisite that makes that rule falsifiable.

### BLUEPRINT.md spans behind this feature

| Candidate | Requirements | BLUEPRINT.md lines and heading | Reviewed outcome |
|-----------|--------------|--------------------------------|------------------|
| `BP-CAND-0171` | `BP-BLUEPRINT-0171-001` | L1480-1491 (5.3 Evidence required before activation) | Specialist availability requires independent outcome and recovery evidence. |

### Contradictions and their resolution

| # | BLUEPRINT.md / prototype says | PRODUCT_SPEC / owner decision / profile says | Resolution |
|---|-------------------------------|-----------------------------------------------|------------|
| C1 | BLUEPRINT.md 5.3: "current production-mode NestJS source applies blanket release containment". | `BP-BLUEPRINT-0171-AC-001`: blanket production denial is insufficient to prove a valid success path. | Resolved: containment is accepted as the interim safety posture but never as acceptance evidence; the validator's `DENIAL_ONLY_EVIDENCE` verdict encodes this. |
| C2 | PRODUCT_REQUIREMENT_REGISTER marks the control `APPROVED_REQUIREMENT` with several cells `PENDING`. | BLUEPRINT.md: nothing is accepted before the independent reconciliation review (`independent_review` null). | OPEN: owner decision LB-06 (subset review and K11 receipt groups). The spec is Draft until that review lands. |
| C3 | BLUEPRINT.md chapter 5 lists "offline restart/conflict where enabled" as evidence. | FIRST_SCHOOL_PORTAL_V1 section 6 is online-only. | Resolved: the offline category is `NOT_APPLICABLE` only with a receipt that cites the online-only profile; it becomes `APPLIES` the first time a family enables an offline portion. |
| C4 | The `departments` prototype tests prove some adverse cases (cross-tenant FK, delete races). | They are not mapped to catalogue operation ids. | Resolved: they are adverse seeds only; mapping is part of D3/D4 and creates no new claim. |
| C5 | This spec requires a CI wrapper that prints the verdict table and a retained evidence directory; the declared D2 write paths contain only the pure helper and its spec, and D3 to D5 only the `departments` module files and specs. | The task catalogue is the graph's authority; D1 cannot rewrite it. | OPEN: write-path reconciliation by the engineering lead to add the wrapper script and evidence location. Until then the validator is proven by the D2 and D5 anchors, and the D3/D4 anchors in `departments.*.spec.ts` only exercise the existing module as an adverse-case seed. |

---

## Acceptance Criteria (Gherkin)

**Background** (applies to every scenario below)

*   **Given** a register fixture of department atomic rows with applicability cells and a set of evidence items exists, including rows deliberately made incomplete
*   **And** an implementation author A and an independent reviewer R are distinct identities
*   **And** the validator runs in a fresh process with no network or database access

### US-12.1 — Require applicability and adverse evidence for each department row

#### Scenario: BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit
*   **Covers:** `BP-BLUEPRINT-0171-001` / `BP-BLUEPRINT-0171-AC-001`
*   **Given** a future department atomic row has an implementation, a "production denies the route" test, and partial applicability cells
*   **When** the acceptance validator is run on the row, whose only success-side evidence is a test that production denies the route and whose applicability cells include `PENDING` entries
*   **Then** for each future department atomic row require explicit applicability and adverse scope/concurrency/privacy/offline/recovery cases
*   **And** blanket production denial is insufficient to prove a valid success path

---

## Test Coverage Map

One row per ac_map entry of every graph task (1 entry x 5 tasks = 5 rows). Anchors are the machine-readable copy in `features/anchors/BPA-DEPARTMENT-ACCEPTANCE.json`. D1 rows are proven by the requirement-trace of this specification; D2 to D5 rows name the Jest or Vitest case that the owning task authors in its declared file. Each name is a target title: the case is added to the existing declared spec (or to a listed new file) and was not matched against titles already in the live repository, so placement in a prototype spec is not evidence that the prototype satisfies the criterion; if the owning task finds an existing test that already proves the criterion it re-titles or re-points to it. New files: `backend/src/common/graph-department-acceptance-policy-helper.spec.ts`, `backend/src/common/graph-department-acceptance-acceptance.spec.ts`.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit | PRODUCT-D1-BPA-DEPARTMENT-ACCEPTANCE | `BP-BLUEPRINT-0171-001` | `BP-BLUEPRINT-0171-AC-001` | `SPEC-CASE requirement-trace` |
| BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit | PRODUCT-D2-BPA-DEPARTMENT-ACCEPTANCE | `BP-BLUEPRINT-0171-001` | `BP-BLUEPRINT-0171-AC-001` | `JEST-CASE backend/src/common/graph-department-acceptance-policy-helper.spec.ts::graph department acceptance policy helper BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit` |
| BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit | PRODUCT-D3-BPA-DEPARTMENT-ACCEPTANCE | `BP-BLUEPRINT-0171-001` | `BP-BLUEPRINT-0171-AC-001` | `JEST-CASE backend/src/departments/departments.service.spec.ts::department acceptance server primitives BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit` |
| BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit | PRODUCT-D4-BPA-DEPARTMENT-ACCEPTANCE | `BP-BLUEPRINT-0171-001` | `BP-BLUEPRINT-0171-AC-001` | `JEST-CASE backend/src/departments/departments.controller.spec.ts::department acceptance joined journey BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit` |
| BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit | PRODUCT-D5-BPA-DEPARTMENT-ACCEPTANCE | `BP-BLUEPRINT-0171-001` | `BP-BLUEPRINT-0171-AC-001` | `JEST-CASE backend/src/common/graph-department-acceptance-acceptance.spec.ts::department acceptance acceptance BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit` |

---

## Agent implementation request

Copy when asking Cursor or Claude Code to implement this feature (`@` this file):

```text
Implement Feature 12 from @features/feature-12-department-acceptance.md on branch `feature/12-department-acceptance`.

Graph tasks in order: PRODUCT-D2-BPA-DEPARTMENT-ACCEPTANCE (pure acceptance validator helper), D3 (use the departments service as exemplar: map existing adverse tests to categories and add the missing ones), D4 (controller-level adverse journeys), D5 (validator acceptance fixtures with mutation proof). Author or re-point every anchor of @features/anchors/BPA-DEPARTMENT-ACCEPTANCE.json in its declared file.
The validator must be deterministic and side-effect free. Do not read the database. Do not weaken the required category list without editing the normative clause that owns it.
Run the canonical backend verification and prove each rule by mutation (revert, fail, restore, pass). Do not implement behavior not in this spec.
```

**Reference updates for this feature:** `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` (the clause that owns the required categories and the gate that enforces it).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-DEPARTMENT-ACCEPTANCE.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- None: every file this feature edits is already a declared write path, and its new tests are listed under `new_paths`.

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] no migration (N/A, recorded); `swagger:export` produces a zero diff and the `openapi-freshness` gate is green
- [ ] isolation / authorization negative tests pass (two tenants and two sibling leaves in the D3/D4 departments adverse cases)
- [ ] report states (no rows, evidenced, pending/rejected, malformed) verified by the D2/D5 anchors; no interactive UI, so no WCAG UI evidence is claimed; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] the validator reports every missing category by name and is byte-identical across two fresh-process runs
- [ ] a denial-only fixture is rejected; a complete fixture is accepted
- [ ] the clause that owns the required category list is cited by the gate (no gate without a clause)
- [ ] the OPEN write-path reconciliation recorded in Blueprint Reconciliation (C5) is closed by the engineering lead before D3 starts, or the affected anchors stay labelled as placement in declared files

---

## Out of Scope

- The department outcomes themselves and their data models: see the family features [Feature 3](feature-03-activities.md), [6](feature-06-boarding.md), [7](feature-07-clinical.md), [10](feature-10-counseling.md), [20](feature-20-ict-support.md), [23](feature-23-library.md), [38](feature-38-transport.md).
- The policy boundary that keeps titles from granting authority: [Feature 13 — Department Policy](feature-13-department-policy.md).
- The operation catalogue, signed release profile and activation state machine: [Feature 15 — Durable Process](feature-15-durable-process.md).
- Running the full canonical verification battery (owned by the verification workflow, not by this feature).
- Any runtime reporting of acceptance status to school users.

---

## Release Status

| Row | Status in FIRST_SCHOOL_PORTAL_V1 | Notes |
|-----|----------------------------------|-------|
| `BP-BLUEPRINT-0171-001` | Full-scope proposal control (`FULL_SCOPE_PROPOSAL_UNAPPROVED`); not in list A, B or C and not named in the profile's referenced-controls list; nothing is enabled | A development-time gate; no user-facing operation. |
| Department family operations | Disabled and absent | The gate has nothing to admit in V1; its first use is the first specialist profile. |
| Waiting on owner decisions | LB-06 subset review and receipt groups (K11); independence rule (K14) | The gate's own approval follows the same path. |
| Post-launch | Becomes blocking for each family row at admission time | Per-row evidence recorded in the retained run directory. |

**Activation blockers from the register (generated).** 1 of the 1 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer for this feature: **only for the scope the release profile enables**; every other row ends at `VERIFIED` or `FIXED-NOT-LIVE` with a named owner action, and nothing below manufactures approval, deployment or production evidence.

### 1. Specification integrity

**Evidence that this spec is the correct, current, complete-enough expression of the intended outcome** (read on 2026-10-09 from the working copy):

- PRODUCT_SPEC row `BP-BLUEPRINT-0171-001` / `BP-BLUEPRINT-0171-AC-001` and the register cells (`BP_GLOBAL_AC_*`) were read.
- BLUEPRINT.md 5.3 (lines 1480 to 1491), reconciled candidate `BP-CAND-0171` and its normative span were read; BLUEPRINT.md chapter 5 and 5.1 give the shared contract the gate checks.
- Observed implementation: `backend/src/departments` tests (cross-tenant FK rejection, locked-parent delete, 100-row cap, narrow staff projection) were inspected as exemplar adverse seeds.
- Owner decisions LB-06 (subset review, receipt groups) and OWNER-DOC-001 (approval receipts) were read; no decision enables any department family.
- Trace completeness: 1 PRODUCT_SPEC requirements, 1 acceptance criteria and 1 reviewed Blueprint candidate are all reachable from a story, a functional requirement, a Gherkin scenario and five anchor rows (the checker `features/check_specs.py` verifies ids, anchors and write-path membership).
- Status honesty: `canonical_blueprint_admission` is false for every requirement decision and `independent_review` is null in `BLUEPRINT_RECONCILIATION.json`, so this spec is `Draft`; it does not approve the requirements it traces.

**Falsifiers** (evidence that would prove this specification wrong, each with the action it triggers)

- If the independent reviewers find the category list omits a failure that a real department incident shows, the clause owning the list must be extended before further rows are admitted.
- If a family can be proven safe by a mechanism the validator cannot express (for example, a physical-custody control), the verdict vocabulary needs a new `MANUAL_CONTROL` category.
- If the validator's report is not understood by reviewers, the report layout fails the usability test and changes.
- Any contradiction row marked OPEN in Blueprint Reconciliation that is resolved against this text returns the work to the earliest affected phase (specification) before any anchor is made green.

### 2. Implementation conformance

Requirement to recovery chain (decision ids from `BLUEPRINT_REQUIREMENT_DECISIONS.json`; signals and recovery controls from the source scenarios in `PRODUCT_DEVELOPMENT_PLAN.md`):

| Requirement | ACs | Decision | Implementation boundary (D3/D4) | Independent evidence (D5 anchor file) | Production signal | Recovery control |
|-------------|-----|----------|----------------------------------|----------------------------------------|-------------------|------------------|
| `BP-BLUEPRINT-0171-001` | 1 | `DECISION::BP-BLUEPRINT-0171-001` | `backend/src/departments/departments.service.ts` | `backend/src/common/graph-department-acceptance-acceptance.spec.ts` | absent applicability/evidence | Retain activation blocker and request exact independent review |

**Detect, contain, reverse if wrong**

- **Detect**: gate failure on a row targeted for admission; stale-digest count; categories repeatedly missing across rows.
- **Contain**: the gate blocks admission; report-only mode for one cycle limits blast radius of a wrong rule.
- **Reverse**: revert the CI configuration or the required-category clause edit; the helper has no runtime effect.
- Mutation proof per guard (revert, watch the anchor fail, restore, watch it pass) is recorded in the round entry of `scripts/masterpiece/state.json` with its `spec_clauses`; a superset check never clears an adverse module on its own.
- Convergence follows the workflow: the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H: ledger integrity, a current Tier A receipt bound to H, and zero open critical-category hypotheses. Repeat counts and zero-finding sweeps are not stopping conditions; learning may change this contract only before the frozen zero anchor.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2 validator and D3/D4 exemplar tests merged; report format fixed. |
| VERIFIED | All 5 anchors green; denial-only, stale, self-authored and wildcard fixtures rejected; complete fixture accepted; byte-identical across two fresh processes. |
| CODE-CONVERGED | Frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H with no finding in the validator. |
| RELEASE-READY | Gate blocking in CI; clause cited; no department row yet admitted, so nothing else to ready. |
| PRODUCTION-COMPLETE | Not applicable as a runtime behavior: this is a development-time control; it is complete when it has gated at least one real family admission with retained evidence. |

**Owned follow-ups (nothing is `FIXED-NOT-LIVE` without a named owner action)**

- Owner: appoint independent reviewers and the receipt groups for N/A categories (LB-06-K11, LB-06-K14).
- Release-authority lane: connect the validator verdict to the ADR-007 admission step when ADR-007 is accepted.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).

---

## V1 preflight row ledger (roadmap P1#16)

No feature bucket owns the preflight checklist as a graph write path. This feature is the one that names it, so the
rule for the FIRST_SCHOOL_PORTAL_V1 row ledger is recorded here. It adds no requirement, acceptance id, route,
capability or release state.

1. The checklist's V1 completion record holds one ledger entry for each checkbox row (`G0.1` to `G8.3`), in source
   order, naming the commit it was read at.
2. Each entry records exactly one of `PASS`, `FAIL`, `PENDING` or `N/A`. `PASS` cites content-addressed evidence
   for the whole row from that commit. `N/A` cites a reason, an approver and evidence; an approval that a later
   signed decision supersedes, and that no owner has ruled on again, leaves the row `PENDING`. Silence is `PENDING`.
3. Every entry that is not `PASS` or `N/A` names what is missing, a file and line that show the gap at that commit,
   and who can close it.
4. The ledger moves no status in the dated row record, the classification or the evidence inventory.
5. A test that only checks the ledger proves no checklist row. Its per-row titles say `NOT_PROVEN` and carry no
   requirement id.
