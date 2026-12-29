# Feature: Library Catalogue, Lending, Reservation and Loss Handling

**Feature ID:** 23
**BrightPath feature:** BPA-LIBRARY
**Branch pattern:** `feature/23-library`
**Status:** Draft
**Created:** 2026-10-09
**Input:** Run the school library as separate, scoped records (title, physical copy, digital licence, reservation, loan, return, loss, fine) whose availability is derived from versioned custody transitions, so concurrent or offline claims reconcile to one valid custody state and fines or losses never block returns or educational records.
**Graph tasks:** PRODUCT-D1-BPA-LIBRARY (spec) · PRODUCT-D2..D5-BPA-LIBRARY (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): no cross-feature edge; always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [Feature 22 — Learner membership](feature-22-learner-membership.md) (learner borrower identity and active membership), [Feature 17 — Employment relationships](feature-17-employment-relationships.md) (staff borrowers), [Feature 19 — Finance collection](feature-19-finance-collection.md) and [Feature 18 — Finance adjustments](feature-18-finance-adjustments.md) (exact-money obligation and correction ledger that fines and replacements must use).
**Related:** PRODUCT_SPEC requirements BP-LIBRARY-CATALOGUE-001, BP-LIBRARY-COPY-REGISTER-001, BP-LIBRARY-CUSTODY-001, BP-LIBRARY-FINE-APPEAL-001, BP-LIBRARY-FINE-ASSESS-001, BP-LIBRARY-LICENCE-REGISTER-001, BP-LIBRARY-LOAN-001, BP-LIBRARY-LOSS-001, BP-LIBRARY-RESERVE-001, BP-LIBRARY-RETURN-001 (candidate BP-CAND-0164, department outcome BP-DEPT-LIBRARY-001); BLUEPRINT.md 5.2 (Library family boundary); OFFLINE_SYNC.md; ADR-005, ADR-006, ADR-007; owner packets LB-07 (school policy values), OWNER-FILE-001 (digital resource files).

---

## User Stories

### US-23.1: Catalogue titles independently of copies and licences
**As a** librarian  
**I want to** create and revise a bibliographic title without creating copies or rights  
**So that** metadata edits never invent availability and existing loans and reservations keep their references

**Priority:** P1  
**Independent test:** Edit a title that has an active loan and a reservation: no copy or licence appears, and the loan and reservation still point to the same title.  
**Owned requirements:** BP-LIBRARY-CATALOGUE-001  
**Acceptance scenarios:** see US-23.1 under Acceptance Criteria

### US-23.2: Register and retire scoped physical copies with custody history
**As a** librarian  
**I want to** register an individually identified physical copy and retire it later  
**So that** duplicate identifiers or wrong-school acquisitions never inflate availability and retirement never hides loan or loss history

**Priority:** P1  
**Independent test:** Register a copy twice with the same identifier and once into the wrong school: both are refused; retire a copy with an outstanding loan: the loan stays open.  
**Owned requirements:** BP-LIBRARY-COPY-REGISTER-001  
**Acceptance scenarios:** see US-23.2 under Acceptance Criteria

### US-23.3: Register digital licences under their exact entitlement
**As a** librarian  
**I want to** register a digital resource licence with its entitlement, concurrency and expiry  
**So that** a catalogue title or physical copy never implies digital rights and exhausted or expired licences deny new access

**Priority:** P2  
**Independent test:** Register a licence with capacity 2 and use it twice, then a third time: the third is denied; after expiry new access is denied but a required return still reconciles.  
**Owned requirements:** BP-LIBRARY-LICENCE-REGISTER-001  
**Acceptance scenarios:** see US-23.3 under Acceptance Criteria

### US-23.4: Reserve a copy or licence allocation without a handover
**As a** learner or staff borrower  
**I want to** reserve an eligible copy or licence allocation  
**So that** two devices can never both take the last reservation and a reservation is never mistaken for a loan

**Priority:** P2  
**Independent test:** Two devices reserve the last copy: exactly one succeeds. Expiry and cancel each release capacity once even if replayed.  
**Owned requirements:** BP-LIBRARY-RESERVE-001  
**Acceptance scenarios:** see US-23.4 under Acceptance Criteria

### US-23.5: Lend a copy and keep custody consistent under races
**As a** librarian  
**I want to** commit a loan against current availability and custody evidence  
**So that** a copy is never loaned twice, wrong borrowers and stale reservations are refused, and a delayed acknowledgement resolves the same loan

**Priority:** P1  
**Independent test:** Check out the same copy from two terminals at once: one loan exists. Replay the delayed acknowledgement: it returns the same loan identity.  
**Owned requirements:** BP-LIBRARY-LOAN-001, BP-LIBRARY-CUSTODY-001  
**Acceptance scenarios:** see US-23.5 under Acceptance Criteria

### US-23.6: Record returns independently of fines and debt
**As a** librarian  
**I want to** record a physical return even when the borrower owes a fine  
**So that** returns are never blocked, availability is released exactly once and disputed condition is separate

**Priority:** P1  
**Independent test:** Return a copy for a borrower with an unpaid fine: the return is recorded. Submit the same return twice: availability is released once.  
**Owned requirements:** BP-LIBRARY-RETURN-001  
**Acceptance scenarios:** see US-23.6 under Acceptance Criteria

### US-23.7: Record and review lost or damaged resources as versioned custody facts
**As a** librarian and library reviewer  
**I want to** record a loss or damage fact and review it  
**So that** an overdue date or missing return never decides loss or culpability automatically and the prior custody evidence survives correction

**Priority:** P2  
**Independent test:** Let a loan pass its due date without return: no loss is recorded. Record a loss, then correct it: both versions and the earlier custody evidence remain.  
**Owned requirements:** BP-LIBRARY-LOSS-001  
**Acceptance scenarios:** see US-23.7 under Acceptance Criteria

### US-23.8: Assess library fines under approved policy and resolve appeals
**As a** librarian, finance approver and borrower  
**I want to** assess a fine or replacement obligation only under an approved policy version and let the borrower appeal  
**So that** no loss record mutates a balance directly, obligations never block return or educational records, and appeals append reasoned corrections

**Priority:** P2  
**Independent test:** Assess a fine with no approved policy version: refused. Appeal an assessed fine in time: the disputed value is preserved and a reversal appends a correction.  
**Owned requirements:** BP-LIBRARY-FINE-ASSESS-001, BP-LIBRARY-FINE-APPEAL-001  
**Acceptance scenarios:** see US-23.8 under Acceptance Criteria

---

## Requirements

### Functional Requirements

- **FR-001** (BP-GLOBAL-AC-003): Every operation in this feature MUST derive tenant, school (ADR-006 leaf) and actor from the verified server-side principal and MUST predicate every applicable tenant, organization/school and resource scope in the NestJS query path; client-supplied scope is never authority, RLS never repairs an unscoped service-role query, and a cross-scope or direct-object-reference attempt is denied with a non-leaking error and a redacted denial log.
- **FR-002** (BP-GLOBAL-AC-002): Every endpoint MUST have a class-validator DTO with bounded lengths, closed vocabularies and `whitelist`/`forbidNonWhitelisted` behaviour; invalid, oversized or malicious input is rejected with no partial effect and no sensitive leakage, and every list endpoint is paginated (max 100 per page) with declared completeness.
- **FR-003** (BP-GLOBAL-AC-004): Every effectful mutation MUST declare its durable idempotency contract (`NONE`, `ZERO_OR_ONE` or a finite effect graph) bound to catalogue operation, intent, actor/scope and semantic digest; retries reproduce the same server-issued effect and an unknown outcome stays visibly indeterminate, never converted to success.
- **FR-004** (BP-AUDIT-WRITE-001): Every protected mutation MUST write its audit fact atomically with the effect (BP-AUDIT-ATOMICITY-001); the audit and operational signals carry opaque identifiers only, never credentials, diagnostic payloads or personal data (BP-GLOBAL-AC-007).
- **FR-005** (BP-RELEASE-AC-001): A requirement not named by an approved release profile MUST have no reachable success path: its routes, navigation and jobs are absent or denied at the server, and an installed route, role label or client flag never enables it. This feature's rows are NOT enabled by FIRST_SCHOOL_PORTAL_V1 unless the Release Status table says so.
- **FR-006** (BP-GLOBAL-AC-008): Every screen of this feature MUST meet WCAG 2.2 AA with loading, empty, error, offline and denied states, keyboard operation and screen-reader names, built with MUI v7 (`sx`/`styled()`), and MUST use plain, locale-neutral wording without Western-format assumptions (BP-GLOBAL-AC-009).
- **FR-007** (BP-GLOBAL-AC-013): Every requirement carries exactly one explicit applicability entry per global criterion and profile; `PENDING` blocks activation, and the operation/capability vocabulary is defined in backend DTOs and OpenAPI and consumed unchanged by the generated TypeScript and Dart projections (CLAUDE.md rule 10).
- **FR-008** (BP-LIBRARY-CUSTODY-001): Availability MUST be derived from versioned copy/licence, reservation and custody transitions (BLUEPRINT.md 5.2 Library), never from a mutable counter such as `available_copies`; each transition is compare-and-set and append-only, so concurrent or offline claims reconcile to exactly one valid custody state with the conflict preserved.
- **FR-009** (BP-LIBRARY-FINE-ASSESS-001): Fines and replacement costs MUST be separate exact-money ledger obligations in the school currency (minor units, one currency per amount, BP-GLOBAL-AC-006) created only by the finance obligation workflow; they MUST NOT block a return or educational records by default.
- **FR-010** (BP-GLOBAL-AC-005): Offline: the first-school profile is online-only. For any future profile that names an offline library journey, only generated, allowlisted operation records may be queued (reserve, loan, return, loss report); each carries an intent id and ends in an explicit committed, conflicted, rejected, stale or indeterminate state, and a conflict never converts into a fine or a block on educational records.
- **FR-011** (BP-LIBRARY-CATALOGUE-001): Creating or revising a library title/catalogue entry MUST be an operation independent of copy, licence and loan state: it writes bibliographic fields only, creates or changes no copy, licence, reservation or loan row, and leaves every existing loan and reservation pointing at the same title id. Acceptance obligations: [BP-LIBRARY-CATALOGUE-AC-001] Changing bibliographic metadata creates no available physical copy or licence and preserves references from existing loans and reservations.
- **FR-012** (BP-LIBRARY-COPY-REGISTER-001): Registering or retiring a physical copy MUST act on one individually identified copy scoped to exactly one tenant and leaf school, with versioned custody and condition; a duplicate `copy_identifier` within (tenant, leaf) or a copy whose acquisition scope differs from the caller's leaf MUST be refused with no availability change, and retirement of a copy with an open loan MUST be refused. Acceptance obligations: [BP-LIBRARY-COPY-REGISTER-AC-001] Duplicated copy identifiers or wrong-school acquisition cannot inflate availability; retirement preserves loan/loss history and does not silently close an outstanding loan.
- **FR-013** (BP-LIBRARY-CUSTODY-001): Control prerequisite (never an operation by itself): every library custody change MUST remain consistent under offline and online races: the server applies at most one valid transition per copy/licence version (compare-and-set), stores every losing intent as `CONFLICTED` with its reason, and never turns a conflict into a fine, loss or educational-record block. Acceptance obligations: [BP-LIBRARY-CUSTODY-AC-001] Two offline borrowers claim the same copy/licence: reconciliation permits one valid custody transition and preserves the conflict; return remains possible without automatic fine or educational-record block.
- **FR-014** (BP-LIBRARY-FINE-APPEAL-001): A library fine dispute MUST be recorded and resolved through a reasoned review by a holder of `library.fine.decide-appeal` who is not the assessor. "Timely" means filed before the appeal-window end computed from the approved fine policy version bound to the obligation (school-local calendar day, INV-TIME rules); while an appeal is open the disputed amount is preserved and not collectable, and a late appeal is handled only by that policy version's late-appeal rule, never by a code default. Acceptance obligations: [BP-LIBRARY-FINE-APPEAL-AC-001] A timely appeal preserves disputed value and notice under actual policy; reversal/correction appends financial facts and a role label or report category cannot decide the outcome.
- **FR-015** (BP-LIBRARY-FINE-ASSESS-001): Assessing a library fine or replacement obligation MUST create exactly one exact-money obligation through the finance ledger, bound to the currency, approved policy version, eligible source (loan, loss or damage fact) and remaining headroom; with no approved policy version, a currency mismatch or no headroom it MUST be refused with `422` and no obligation. Acceptance obligations: [BP-LIBRARY-FINE-ASSESS-AC-001] A loss record cannot directly mutate balance; currency, policy version, eligible source and remaining headroom are bound and the obligation never blocks return or educational records by default.
- **FR-016** (BP-LIBRARY-LICENCE-REGISTER-001): Registering or changing a digital resource licence MUST record its exact entitlement reference, concurrency limit (> 0) and expiry instant; digital access is granted only against an active licence seat, never from a title or a physical copy, and an expired or exhausted licence denies new access while open returns/reconciliations still complete. Acceptance obligations: [BP-LIBRARY-LICENCE-REGISTER-AC-001] A catalogue title or physical copy cannot imply digital use rights; expired or exhausted concurrent licence capacity denies new access while preserving required return/reconciliation.
- **FR-017** (BP-LIBRARY-LOAN-001): Committing a loan MUST bind one authorized borrower and one copy against the current custody version: at most one open loan per copy (partial unique index), refusal for a borrower or copy outside the caller's leaf, a stale reservation or a licence mismatch, and a replay with the same `intent_id` returns the same loan id. Acceptance obligations: [BP-LIBRARY-LOAN-AC-001] Concurrent checkout cannot loan the same copy twice; wrong borrower/school, stale reservation and licence mismatch refuse, while delayed acknowledgement resolves the same loan identity.
- **FR-018** (BP-LIBRARY-LOSS-001): A lost or damaged resource MUST be recorded by an explicit human operation as a versioned custody fact and reviewed by a distinct reviewer; no job, due date or missing return creates a loss, culpability or obligation, and a correction appends a version that keeps the prior custody evidence. Acceptance obligations: [BP-LIBRARY-LOSS-AC-001] A due-date expiry or unrecorded return cannot automatically establish loss or culpability; investigation/correction preserves prior custody evidence and separate financial policy.
- **FR-019** (BP-LIBRARY-RESERVE-001): A reservation MUST claim one eligible copy or licence allocation through the transition table with concurrent capacity protection; expiry and cancel each release capacity exactly once however often they are replayed, and a reservation never records a loan or physical handover. Acceptance obligations: [BP-LIBRARY-RESERVE-AC-001] Two offline devices cannot both acquire the last reservation on sync; expiry/cancel replay releases capacity once and a reservation is not a loan or physical handover.
- **FR-020** (BP-LIBRARY-RETURN-001): Recording a return MUST be independent of fine payment or borrower debt: it never reads fine or debt state as a precondition, releases availability exactly once (duplicate returns replay the first result), preserves the loan history and records disputed condition as a separate fact. Acceptance obligations: [BP-LIBRARY-RETURN-AC-001] An outstanding fine cannot block recording a physical return; duplicate return releases availability once, preserves the loan history and exposes disputed condition separately.
- **FR-021** (BP-LIBRARY-FINE-APPEAL-001, BP-LIBRARY-FINE-ASSESS-001, BP-LIBRARY-RETURN-001, BP-RELEASE-AC-001): The live prototype routes listed under API Requirements MUST NOT become the success path of any requirement here. Before any profile enables a library row: `POST /library/return/:borrowingId` stops creating a fine inside the return transaction (`DAILY_OVERDUE_FINE` removed); `POST /library/fines/:id/pay` and `POST /library/fines/:id/waive` are removed or re-pointed so that payment is recorded only through the finance ledger and a waiver is an appeal decision or appended correction by the `library.fine.decide-appeal` capability, never a role-label (`ADMIN`, `LIBRARIAN`) mutation; and `available_copies` is no longer written. A route-inventory test proves each legacy route is absent or re-pointed.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-LIBRARY-CATALOGUE-001`, `BP-LIBRARY-COPY-REGISTER-001`, `BP-LIBRARY-FINE-APPEAL-001`, `BP-LIBRARY-FINE-ASSESS-001`, `BP-LIBRARY-LICENCE-REGISTER-001`, `BP-LIBRARY-LOAN-001`, `BP-LIBRARY-LOSS-001`, `BP-LIBRARY-RESERVE-001`, `BP-LIBRARY-RETURN-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-LIBRARY-CUSTODY-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- None of the ten library rows is in list A, B or C of FIRST_SCHOOL_PORTAL_V1; all are FULL_SCOPE_PROPOSAL_UNAPPROVED and disabled for the first school.
- The live `library` module (books with `total_copies`/`available_copies`, borrowings, reservations, fines, digital resources) is current-state evidence, not an approved design. Its title, copy and loan concepts are merged in one `library_books` row.
- The live return helper creates a daily overdue fine of a fixed amount (a compile-time `DAILY_OVERDUE_FINE`) inside the return transaction; this contradicts policy-versioned assessment and is a gap for D3, not a rule.
- Fine amounts and replacement costs use the school's single currency (profile section 7). A multi-currency library is out of scope.
- Borrowers are learners (Feature 22) or staff (Feature 17); a borrower's identity and school scope come from the verified principal and membership, never from a request field.
- The native app is not part of the first profile; any phone-first library circulation is a later profile decision and would need its own wireframes before Flutter work (CLAUDE.md).

## Edge Cases

- Two terminals check out the same copy in the same instant: one loan, one conflict result; the loser sees "copy no longer available" and the conflict is retained.
- A copy identifier is registered twice, or into a sibling school: refused; availability is unchanged.
- A copy with an outstanding loan is retired: retirement is refused or deferred; the loan is not closed silently.
- A licence reaches its concurrent limit or expiry while a borrower has it open: new access is denied; the existing return or reconciliation still completes.
- An offline device reserves the last copy while another reserves it online: on sync exactly one reservation stands and the other is marked conflicted, not lost.
- A reservation expires and the expiry job is replayed: capacity is released once.
- A loan passes its due date: no loss, culpability or fine is created by the passage of time alone.
- A return is recorded twice (double scan): availability is released once; the second call returns the first result.
- A fine is assessed for a borrower whose school differs from the loan's school: refused as a scope mismatch.
- An appeal arrives after the policy window: handled by the policy's late-appeal rule; the disputed value is still preserved until decided.
- A role label (e.g. a librarian role) attempts to decide an appeal: refused; only the reasoned authorized reviewer capability decides.

## Success Criteria

- **SC-001**: All 10 requirements and 10 acceptance criteria have a Gherkin scenario, 50 Test Coverage Map rows and an anchor that fails when its guarantee is removed (BP-GLOBAL-AC-012).
- **SC-002**: A concurrency test with at least two parallel checkouts of one copy yields exactly one loan and one retained conflict, repeated across a stress loop without a double loan.
- **SC-003**: Replaying a return, a reservation cancel or a reservation expiry any number of times changes availability exactly once.
- **SC-004**: No code path creates a fine, loss or block on educational records from time passing alone; a search of the library module for an unconditional fine constant fails the gate.
- **SC-005**: Every fine and replacement amount in tests carries an explicit currency and exact minor units; a mixed-currency attempt is refused.

---

## Data Ownership & Isolation

Authority is never inferred from a role label, rank or wildcard (`docs/architecture/RBAC.md`). The authoritative boundary is NestJS authorization plus explicit tenant and school/resource predicates; client navigation and guards are presentation only. Backend Prisma runs as `service_role` and bypasses RLS, so RLS independently protects non-bypassing roles but can never repair an unscoped backend query. The ADR-006 topology applies: one group root, one school per leaf, with sibling leaves isolated from each other.

| Rule | Requirement |
|---|---|
| Tenant and school scope | Titles, copies, licences, reservations, loans, losses and fines carry `tenant_id` and the leaf `organization_id`; every query predicates both. A copy belongs to exactly one leaf and cannot be loaned to a borrower of another leaf. |
| Borrower scope | A borrower is a verified learner (active membership) or staff member of the same leaf; a loan, reservation or fine request naming a borrower of another leaf or tenant is refused with the uniform not-found. |
| Seat holder scope (PROVISIONAL, ledger BM-059, INV-TENANCY-100) | A licence seat holder is looked up as a user of the tenant whose profile belongs to the licence's leaf; a holder of another leaf or tenant, and an unknown id, answer the same `404` and nothing is written. A shared-resource permission names a user of the tenant only, because grants are tenant-wide. Owner question: may a user of another leaf, or a tenant-wide staff member, hold a school's seat? And should the holder id name a user, as the API publishes it, or the learner or staff borrower record the seat is bound to? |
| Self-service | A learner or staff borrower sees only their own reservations, loans and fines; guardians see a learner's only through Feature 21 relationships (not enabled in the first profile). |
| Capabilities | Distinct capabilities: `library.catalogue.write`, `library.copy.write`, `library.licence.write`, `library.reserve`, `library.loan.commit`, `library.return.record`, `library.loss.record`, `library.loss.review`, `library.fine.assess`, `library.fine.decide-appeal`. No role label (including librarian or admin) grants authority by itself, and `fine.decide-appeal` excludes the assessor. |
| Reviewer separation | The actor who records a loss, assesses a fine or decides an appeal differs from the next reviewer as the school policy requires (LB-07); reviewer conflicts are refused. |
| Audit | Every custody transition, reservation capacity change, loss version, assessment, appeal decision and correction writes an atomic audit fact with the intent id. |

---

## Key Entities

- **CatalogueTitle**: bibliographic record; has no availability of its own and is independent of copies, licences and loans.
- **LibraryCopy**: individually identified physical copy with condition and a versioned custody state, scoped to one leaf.
- **DigitalLicence**: entitlement, concurrency limit and expiry for a digital resource; separate from the title and from any physical copy.
- **Reservation**: claim on a copy or licence allocation with expiry; not a loan and not a handover.
- **Loan**: committed borrower/copy custody with a stable identity that survives retries and delayed acknowledgement.
- **CustodyTransition**: append-only version of a copy or licence allocation state (available, reserved, on loan, returned, lost, retired) with actor and intent id.
- **ReturnRecord**: independent record of a physical return and the separately disclosed condition.
- **LossRecord**: versioned lost/damaged fact with investigation and correction; never inferred from dates.
- **FineObligation**: exact-money obligation (currency, policy version, source, remaining headroom) created through the finance ledger, plus **FineAppeal** and its appended corrections.

---

## API Requirements

NestJS is the only business API. No library operation is enabled in the first-school profile; the table is the target contract. Lists are cursor-paginated (limit 1..100) and every mutation carries an `intent_id`.

| Operation | Method and path (proposed) | Purpose | Authorization predicate | Idempotency |
|---|---|---|---|---|
| Create / revise title | `POST /library/titles`, `PATCH /library/titles/:id` | Bibliographic metadata only | `library.catalogue.write` for the leaf | `ZERO_OR_ONE` |
| Register / retire copy | `POST /library/copies`, `POST /library/copies/:id/retire` | Scoped copy with condition | `library.copy.write`; identifier unique per tenant and leaf | `ZERO_OR_ONE` |
| Register / change licence | `POST /library/licences`, `PATCH /library/licences/:id` | Entitlement, concurrency, expiry | `library.licence.write` | `ZERO_OR_ONE` |
| Reserve / cancel | `POST /library/reservations`, `DELETE /library/reservations/:id` | Capacity-protected claim | `library.reserve`; borrower is the verified actor or a delegated librarian action | `ZERO_OR_ONE` |
| Commit loan | `POST /library/loans` | Borrower/copy against current availability | `library.loan.commit`; copy, borrower and reservation all in the same leaf | `ZERO_OR_ONE`; replay returns the same loan id |
| Record return | `POST /library/loans/:id/return` | Return independent of fines | `library.return.record` | `ZERO_OR_ONE` |
| Record / review loss | `POST /library/losses`, `POST /library/losses/:id/review` | Versioned custody fact | `library.loss.record`, `library.loss.review` (distinct actors) | `ZERO_OR_ONE` |
| Assess fine | `POST /library/fines` | Obligation via finance ledger under approved policy version | `library.fine.assess` + finance obligation capability | `ZERO_OR_ONE` |
| Appeal fine | `POST /library/fines/:id/appeal`, `POST /library/fines/:id/appeal/decision` | Preserve disputed value; reasoned correction | borrower standing; `library.fine.decide-appeal` | `ZERO_OR_ONE` |

Error codes: `400` DTO, `401`, `403` capability missing, `404` uniform for out-of-scope ids, `409` custody conflict (copy already loaned, last reservation taken), `410` expired reservation or licence, `422` no approved policy version / currency mismatch, `429`. Money is returned as an exact decimal string with its currency code. Rate limits: every route uses the application throttler with atomic shared counters (SECURITY_SPEC 1.2); desk mutations (loan, return, reserve) get a per-principal bucket and the fine/appeal routes a stricter per-principal bucket; numeric values start from the provisional defaults in `backend/src/app.module.ts` and are calibrated for a shared-NAT school by LB-34 before any profile enables a row. OpenAPI regenerated through `swagger:export`; clients regenerated by the pinned scripts only.

### Existing operations in the live repository (current-state inventory, read-only evidence; not approval)

| Method | Path | Handler | Controller | Declared role/capability guard |
|---|---|---|---|---|
| `POST` | `/library/borrow` | `borrowBook` | `library-circulation.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `POST` | `/library/return/:borrowingId` | `returnBook` | `library-circulation.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `GET` | `/library/borrowings` | `findBorrowings` | `library-circulation.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER |
| `POST` | `/library/reservations` | `createReservation` | `library-circulation.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT |
| `DELETE` | `/library/reservations/:id` | `cancelReservation` | `library-circulation.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT |
| `GET` | `/library/reservations` | `findReservations` | `library-circulation.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `GET` | `/library/fines` | `findFines` | `library-fines.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `POST` | `/library/fines/:id/pay` | `payFine` | `library-fines.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `POST` | `/library/fines/:id/waive` | `waiveFine` | `library-fines.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `GET` | `/library/resources` | `list` | `library-resources.controller.ts` | UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.HOD, UserRole.TEACHER (`logUsage` also UserRole.STUDENT) |
| `POST` | `/library/resources` | `create` | `library-resources.controller.ts` | UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.HOD, UserRole.TEACHER (`logUsage` also UserRole.STUDENT) |
| `POST` | `/library/resources/permissions` | `grantPermission` | `library-resources.controller.ts` | UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.HOD, UserRole.TEACHER (`logUsage` also UserRole.STUDENT) |
| `POST` | `/library/resources/:resourceId/publish` | `publish` | `library-resources.controller.ts` | UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.HOD, UserRole.TEACHER (`logUsage` also UserRole.STUDENT) |
| `POST` | `/library/resources/:resourceId/usage` | `logUsage` | `library-resources.controller.ts` | UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.HOD, UserRole.TEACHER (`logUsage` also UserRole.STUDENT) |
| `GET` | `/library/borrowings/student/:studentId` | `findStudentBorrowings` | `library-student.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT |
| `POST` | `/library/books` | `createBook` | `library.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `GET` | `/library/books` | `findAllBooks` | `library.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT |
| `GET` | `/library/books/:id` | `findBook` | `library.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.TEACHER, UserRole.STUDENT |
| `PATCH` | `/library/books/:id` | `updateBook` | `library.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `DELETE` | `/library/books/:id` | `deleteBook` | `library.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN |
| `GET` | `/library/stats` | `getStats` | `library.controller.ts` | UserRole.ADMIN, UserRole.LIBRARIAN, UserRole.PRINCIPAL |

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

Portal only for the near term (MUI v7). Existing pages that D4 will reshape (live repo, read-only evidence): `apps/portal/src/pages/library/LibraryDashboard.tsx`, `LibraryManagement.tsx`, `LibraryManagementPage.tsx`, `LibraryBookManagement.tsx`, `BorrowingHistory.tsx`, `OverdueBooks.tsx` (and `overdue.ts`).

| View | Content | States |
|---|---|---|
| Catalogue | Titles with derived availability (never a typed number), search and filters, cursor paging | loading; empty "No titles yet"; error with request id; offline banner, nothing queued; denied |
| Copies and licences | Copy list with condition and custody history; licence list with seats used and expiry | same set; stale-version conflict state |
| Circulation desk | Checkout, return and reservation panels; a visible conflict result when a copy was just taken; return works even when a fine is shown | conflict, success, "already returned" |
| Loss and damage | Record, review and correction history; no automatic "lost" label from overdue status | empty, pending review, corrected |
| Fines and appeals | Obligation list with currency, policy version and remaining headroom; appeal form; reversal history | empty, appealed, corrected |
| Borrower self-view | My loans, reservations and fines only | empty, error, denied |

Accessibility: WCAG 2.2 AA; status by text and icon, not colour alone; keyboard-complete desk; large touch targets for shared devices at a circulation desk; names and titles in any script render without truncation of meaning (BP-GLOBAL-AC-009). English only in the first profile (OWNER-UX-001).

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

Current state (`backend/prisma/schema.prisma`): `library_books` (title and copy merged: `total_copies`, `available_copies`, `condition`, `shelf_location`, `purchase_price` Decimal(10,2) without a currency column), `library_borrowings` (borrower_type, borrower_id, `fine_amount` Decimal(10,2), `fine_paid` Boolean), `library_fines` (`amount` Decimal(10,2), status string, waive fields), `library_reservations` (student or staff, status string). Availability is a mutable counter; a fine amount lives on the borrowing; `purchase_price`/`amount` carry no currency; there is no licence, copy, custody-version, loss or appeal table.

Required target (migrations only; RLS on every table; `tenant_id` and `organization_id` on every row; reversible):

| Table | Key columns | Constraints |
|---|---|---|
| `library_titles` | `id`, `tenant_id`, `organization_id`, bibliographic fields, `language` | no availability columns |
| `library_copies` | `id`, `tenant_id`, `organization_id`, `title_id`, `copy_identifier`, `condition`, `custody_state`, `version`, `retired_at` | unique (tenant_id, organization_id, copy_identifier); state CHECK |
| `library_licences` | `id`, `tenant_id`, `organization_id`, `title_id`, `concurrency_limit`, `expires_at`, `entitlement_ref` | limit > 0; expiry timestamptz |
| `library_custody_transitions` | `id`, `tenant_id`, `organization_id`, `target_kind`, `target_id`, `from_state`, `to_state`, `intent_id`, `actor_id`, `occurred_at` | append-only; unique (tenant_id, intent_id) |
| `library_reservations` | `id`, `tenant_id`, `organization_id`, `target_kind`, `target_id`, `borrower_ref`, `expires_at`, `state` | partial unique index on one active reservation of the last capacity unit enforced through the transition table |
| `library_loans` | `id`, `tenant_id`, `organization_id`, `copy_id`, `borrower_ref`, `due_on`, `returned_at`, `intent_id` | partial unique index (copy_id) where returned_at is null |
| `library_losses` / `library_loss_versions` | `tenant_id`, `organization_id`, `copy_id`, `loan_id`, `version`, `kind` (lost/damaged), `recorded_by`, `reviewed_by`, `supersedes_version` | append-only versions; reviewer differs from recorder |
| `library_fine_obligations` | `id`, `tenant_id`, `organization_id`, `loan_id`, `amount_minor`, `currency`, `policy_version`, `ledger_ref`, `state` | currency not null; amount_minor integer; references the finance ledger |
| `library_fine_appeals` | `id`, `tenant_id`, `organization_id`, `fine_id`, `filed_at`, `decision`, `reasoning`, `decided_by` | decided_by differs from assessor |

Migration backfills copies from `total_copies`, converts borrowings and fines, drops no table until dual-read is proven. No generated Supabase types or client files are hand-edited. Decimal money serializes as a JSON string; the target stores integer minor units plus currency.

---

## Security, Privacy & Offline

**PII and data classes:** borrower identity and reading history are personal data of learners (often children) and staff; reading history is minimized, not exposed to other borrowers, and excluded from analytics. Fine disputes may include reasons and are visible only to the assessor, reviewer and borrower.

**Audit events:** `library.title.revised`, `library.copy.registered|retired`, `library.licence.registered|changed`, `library.reservation.created|cancelled|expired`, `library.loan.committed`, `library.return.recorded`, `library.loss.recorded|reviewed|corrected`, `library.fine.assessed`, `library.appeal.filed|decided|reversed`, `library.access.denied`.

**Threats specific to this feature:** double loan through a race, availability inflation through duplicated or cross-school copy identifiers, silent closure of an outstanding loan by retirement, automatic culpability from dates, fine or loss used as leverage against return or educational records, IDOR across sibling schools, and digital-rights leakage from a title or copy.

**Threats considered (STRIDE-level, per `SECURITY_SPEC.md`):** spoofing of the acting principal (actor always from the verified session, never from a body field); tampering with scope (tenant/school/resource ids in paths and bodies are untrusted); repudiation (append-only audit facts with actor, scope, operation id and request id); information disclosure (minimized projections, redacted logs and telemetry, uniform not-found for foreign resources); denial of service (pagination caps, per-route throttling, bounded payloads); elevation of privilege (no role-label authority, no operation reachable through a sibling capability).

**Offline (rule 6 of `CLAUDE.md`):** online-only in the first-school profile; any future offline library journey is separately named by a release profile (see FR on offline operations). The portal's generic offline queue is disabled for the first-school profile (FIRST_SCHOOL_PORTAL_V1 section 6); this feature adds no service-worker cache, IndexedDB or localStorage business data and no replayable write. Recovery point: every server-acknowledged commit is durable; unsaved form input on a lost device or tab is lost and the UI says so.

---

## Non-Functional Requirements

No numeric latency, byte, memory, battery or frame threshold is approved by `UX_SPEC.md` section 9 or any owner decision; this spec therefore invents none. Each threshold below is a profile-evidence item that stays OPEN until a release profile records it from measurement (decision owner: the release-profile approver at PROFILE-R1, 2026-11-06 latest).

Fixed constraints that do not wait for measurement:
- Every list endpoint is cursor-paginated with at most 100 rows per page and declares completeness (BP-PAGE-COMPLETENESS-001); no unbounded result set.
- Web surfaces meet WCAG 2.2 AA (BP-GLOBAL-AC-008); the supported-browser and device matrix is the one named by FIRST_SCHOOL_PORTAL_V1 section 7 (current Chrome or Edge on Windows laptops; current Chrome on a current, obtainable low-end Android phone, measured).
- Money uses exact decimal/minor units and one currency per amount; dates use the authoritative school timezone and calendar (BP-GLOBAL-AC-006).
- Sensitive data is minimized, purpose-bound, redacted from telemetry and retained or deleted under the approved data-class policy (BP-GLOBAL-AC-007); retention periods are planning values for counsel (LB-08), not set here.

Evidence the release profile must record per critical journey of this feature: representative device/OS and adverse network, warm/cold/cache states, percentile task time, error rate, transferred bytes and memory, the measurement method and raw trace, the abort threshold and its owner (`UX_SPEC.md` section 9, UX-BUDGET-AC-001).

Feature-specific constraints:
- **Scale (planning, profile section 9):** up to 1,500 learners and 150 staff at the first school implies titles in the tens of thousands, copies in the tens of thousands and loans in the hundreds of thousands over years; availability and overdue queries use indexes on (tenant, leaf, state) and keyset paging; derived availability must be computed or cached with a single-writer invalidation, never by scanning history per request.
- **Concurrency:** a copy admits exactly one active loan (partial unique index); a licence admits at most its concurrency limit; verified under parallel load in D5.
- **Availability and RPO/RTO:** circulation is not safety-critical; a manual paper fallback procedure for outages is named in the runbook. Any server-acknowledged loan is durable. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** titles, authors and borrower names in any script; sorting and search use locale-aware collation; dates in the school timezone (the overdue boundary is the school-local day, as the live return helper already resolves); currency shown with its code.
- **Data retention:** loan and reading history retention is a counsel decision (LB-08); fine and appeal records follow the finance retention class.
- **Budgets:** circulation-desk task times and transferred bytes on the representative low-end device are profile evidence, OPEN until measured.

---

## Observability & Operations

Every operation emits a redacted structured log line (operation id, request id, tenant and school as opaque ids, outcome class, latency; never request bodies, credentials, tokens or personal data), a counter and latency histogram by outcome, and an audit fact for protected mutations (BP-AUDIT-WRITE-001). Authorization denials are counted and logged without protected identifiers or payloads. Production signals follow BP-GLOBAL-AC-011: user-outcome success, failures, latency, traffic, saturation, queue and reconciliation age, and denials, without high-cardinality or personal-data labels. The alert owner is decided (the platform owner as solo on-call in school hours, OWNER-OPS-001-ONCALL) and alerts route through the OPS-ALERTING-001 provider; numeric alert thresholds and runbooks are profile evidence (LB-26) that stay OPEN until the owner sets them, and any recommended default in this file is a planning value; product analytics and session replay stay off for the first school (LB-26).

Feature-specific signals: counters for `library.loan.committed|conflicted`, `library.return.recorded|duplicate`, `library.reservation.created|expired|conflicted`, `library.fine.assessed|appealed|reversed`; gauges for oldest unreconciled conflict and for outstanding obligations by age (no borrower labels). A rising conflict count is an operations signal (threshold and owner OPEN, OWNER-OPS-001). Runbook entries: recover availability after a failed job (rebuild derived availability from the transition table), resolve a conflicted offline claim, correct a wrongly assessed fine through an appended reversal, and the manual paper circulation procedure for outages. Support tooling: audit search by loan id or copy identifier; no tool edits a custody row.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation | Recovery |
|---|---|---|---|---|
| Network loss during a write | Client request timeout or transport error; no response | Explicit offline/failed state; nothing is saved locally; message says unsaved input is lost if the tab or device is lost | Retry online with the same `intent_id`; the server returns the first outcome (zero-or-one effect) | User retries; if the outcome is indeterminate the UI shows status and reconciles on next load |
| Duplicate or replayed request | Idempotency key collides with an existing intent bound to the same operation, actor, scope and digest | Original result returned; no second record | `idempotency_key` bound to operation + intent + actor/scope + semantic digest; a different digest under the same key is a conflict | None needed; the duplicate is observable in the audit trail |
| Concurrent edit of one record | Version or compare-and-set mismatch | Conflict message naming the changed fields; the user's draft is kept on screen | One ordered outcome; the loser is never silently overwritten | User reloads and reapplies; history preserved |
| Lost response after commit | Client sees timeout though the server committed | Status lookup by intent id shows committed | Reconcile by `intent_id`; uncertainty never converts to a second effect | Read the committed state; no retry-driven duplication |
| Access revoked mid-flow | Authorization re-evaluated at each protected boundary; grant or session revoked | Next call returns the standard denial; screen shows the denied state and keeps no protected data | A revoked actor's in-flight intent is refused at commit, not honoured from a stale check | Re-grant through the grant workflow; sessions re-established through the BFF |
| Sibling-school or foreign-tenant identifier supplied | Scope predicate returns no row | Uniform not-found; no existence signal | No state change | None; denial counted and logged without identifiers |
| Two devices claim the last copy or seat | Compare-and-set on the copy/licence version fails for the second claim | Second device shows "no longer available" and the retained conflict | One valid transition; the conflicting intent is stored as conflicted, not discarded | Borrower reserves another copy or joins a queue; librarian can review the conflict |
| Return recorded while the borrower has an unpaid fine | Return call succeeds independent of fine state | Return confirmed; fine still shown separately | Return is `ZERO_OR_ONE`; a double scan releases availability once | None needed |
| Reservation expiry job replayed | Transition table already holds the release for that reservation | No visible change | Release keyed to the reservation id; second run is a no-op | None |
| Retiring a copy with an open loan | Open-loan check inside the retire transaction | Refusal explaining the open loan | Retirement is atomic with the check | Record the return or loss first, then retire |
| Fine assessed against a stale or missing policy version | Policy version lookup at assessment time | Refusal naming the missing policy | No obligation created; retry after policy approval is a fresh intent | Owner approves a policy version (LB-07) |
| Offline claim reaches the server after the copy moved | Version mismatch at sync | Claim shown as conflicted with the reason | Allowlisted operation record ends in an explicit conflicted state; never converted to a fine or block | Borrower reapplies online; librarian resolves |

---

## Rollout, Migration & Feature Flags

Release-profile gating comes first: a requirement not named by an approved profile has no reachable success path (BP-RELEASE-AC-001), so this feature ships dark. Nothing is activated by deploying code; activation is the ADR-007 runtime envelope plus the owner's trust decisions (TRUST-R1 by 2026-10-30, TRUST-R2 by 2026-11-16, PROFILE-R1 by 2026-11-06), and no live Supabase action happens before development and testing are complete (owner policy 2026-09-29). Schema changes follow expand/contract: add nullable or new tables and backfill first, dual-read behind the flag, switch reads, then contract in a later release; every migration has a rehearsed rollback or forward-recovery path (BP-GLOBAL-AC-010). A kill switch disables the feature's routes server-side and leaves data intact.

Order: (1) add the new tables empty with RLS and `tenant_id` (titles, copies, licences, custody transitions, loans, losses, fine obligations, appeals); (2) backfill copies from `library_books.total_copies` (one copy row per counted copy, identifiers generated and flagged `generated`), loans from open `library_borrowings`, fines from `library_fines` with the school currency applied from the tenant setting and a marker `legacy_policy`; rows whose leaf or currency cannot be resolved are quarantined for review, never defaulted; (3) dual-read comparison of derived availability against `available_copies` in a non-production environment; (4) switch circulation writes to the transition table, stop auto-creating a fine inside the return transaction and move assessment to the policy-versioned workflow; (5) contract: drop the counters and the on-borrowing fine fields in a later release. Flags: `library.custody` (derived availability), `library.fines-policy`, each default off and server-evaluated; a flag can only narrow what the active release profile admits, never enable an operation the profile does not list (ADR-007, BP-RELEASE-AC-001); the module is dark in the first-school profile. Kill switch answers the standard disabled response and leaves data intact. Rollback: steps 1-3 are additive; step 4 is reversible by flag while the old counters are still written.

---

## Dependencies, Risks & Open Questions

**Upstream:** [Feature 22 — Learner membership](feature-22-learner-membership.md) (active learner membership for borrowers), [Feature 17 — Employment relationships](feature-17-employment-relationships.md) (staff borrowers), [Feature 19 — Finance collection](feature-19-finance-collection.md) and [Feature 18 — Finance adjustments](feature-18-finance-adjustments.md) (exact-money ledger, correction and reversal), Feature 21 (relationships for guardian visibility, later), `OFFLINE_SYNC.md` for any offline profile, OWNER-FILE-001 for digital resource files. **Downstream:** reporting of library usage (bounded views only).

| Risk | Mitigation |
|---|---|
| The merged `library_books` row hides copy-level custody; counters drift under concurrency | Copy table plus transition table; derived availability; D5 parallel stress |
| The fixed overdue fine constant is mistaken for school policy | Remove the constant; fines only through an approved policy version and the finance ledger |
| Fines used to block returns or records | Return path independent of fines; explicit negative tests |
| Currency is missing on legacy amounts | Backfill from the tenant currency with a quarantine for unresolved rows; refuse mixed currency |
| Digital licence rights implied by a title | Licence table separate from titles; access denies when no active licence seat |

| Open question | Owner | Due |
|---|---|---|
| Library fine policy values (rate, grace, cap, appeal window, currency) | Owner via LB-07 | PROFILE-R1 2026-11-06 for the first-school decision; later profile for the rest |
| Reading-history retention and who may see it | Counsel via LB-08 | PROFILE-R1 2026-11-06 |
| Whether any profile names an offline library journey (and which ops are allowlisted) | Owner (OWNER-UX-001 question 2 family) | Before any native library work |
| Digital resource file handling (uploads/read URLs) | Owner via OWNER-FILE-001 | Before D3 for digital resources |
| OPEN: alert thresholds and owner for `library.loan.conflicted`, oldest-unreconciled-conflict age and outstanding-obligation age | Owner via OWNER-OPS-001 / OPS-ALERTING-001 | Before any profile enables a library row. Recommended default: ticket when any conflict stays unreconciled for more than 1 school day; page on any double open loan for one copy (invariant breach, must be 0) |
| OPEN: circulation-desk latency and data budgets | Release-profile approver (UX_SPEC section 9, OWNER-UX-001) | PROFILE for the enabling profile. Recommended planning values until measured: loan/return/reserve p95 <= 400 ms server-side, catalogue page (100 rows) p95 <= 600 ms and <= 50 KB gzip on the reference low-end Android phone |

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **LB-08-RETENTION** (DECIDED-PENDING-EVIDENCE). Retention and legal-hold periods across 40+ specs (audit facts, operational logs, files, messages, tickets, membership history, reading history, visitor/round/incident evidence, archived tenants, events, receipts, job rows, error reports, signals, outbox payloads, consumed-invitation hashes). **Decided value:** Counsel sets every period in the LB-08 matrix; no retention period is defaulted in code (convention 14) and nothing is collected for real before the matrix exists. Provisional planning targets handed to counsel as the brief: platform audit facts and denial facts referencing restricted domains never shorter than the longest case retention the matrix sets (feature 10); visitor entries and round observations 12 months, incident evidence per matrix with legal hold (feature 33); non-financial provider receipts 13 months, financial receipts kept with the financial record they settle (feature 55); job rows 30 days completed and 90 days failed/blocked/cancelled with payloads nulled at completion (feature 95); backend error reports at most 30 days (LB-26, feature 83); event feed: no promised horizon, full resync beyond the watermark (feature 26); tertiary signal/evidence per feature 85 NFR; archived-tenant deletion after confirmed data return within counsel's period, with backup age-out shorter than the deletion promise or purge-on-request (LB-06-F12, LB-08-RIGHTS-INCIDENT). Every implementation reads the period from a versioned policy row and refuses to purge or to promise retention when the row is absent. Evidence that changes it: counsel's signed matrix (draft 2026-11-13, final 2026-11-27).
- **LB-07-VALUES** (DECIDED-PENDING-EVIDENCE). School policy values needed by many specs (README: LB-07 in 8 specs; plus every spec item owned by 'school via LB-07'): assessment moderation/appeal (01), eligibility/recognition (03), admission policy and states (04), safeguarding/placement/handover and clinical protocols (06, 07), emergency authority (09), fee schedule, cash custody, allocation, discounts, due policy (18, 19), promotion/repeat/graduation (22), curriculum, calendar and levels (24), library fines (23), attendance registers/statuses/correction window (31), vehicle safety evidence (38), event holds/waitlists (46), quiet hours (47), alumni fund catalogue (48), asset approval thresholds and accounting fields (58, 59), independent safety reviewer (60), cue reviewer and window (63), review rules (64), late/missing work and text ceiling (65), content categories (66), topic publishers and appeal windows (67, 68), quiz policy and categories (70, 71), timetable values (89). **Decided value:** LB-07 Option A governs: the school's own written policies are encoded as versioned configuration the school signs off; BrightPath invents no policy value. Product-safety defaults that bind until a signed version exists: every dependent operation is disabled (absent); no default-present attendance, no mark-all; no self-approval of grades, no preparer-approver overlap in finance; corrections append with a reason; allocation is an explicit preparer act; no fine, penalty, waitlist, hold, appeal window or category exists until the school supplies it (create is refused, not defaulted); quiz post-deadline saves are not authorised; late/missing treatment is the explicit value 'none'. Dates: assessment policy 2026-11-06 (else the eight grade rows leave the profile), attendance and finance 2026-11-13. Evidence that changes it: the school's signed policy version for that domain.
- **LB-33** (DECIDED-PENDING-EVIDENCE). Performance and capacity budgets introduced by specs: circulation desk (23), revocation propagation and authorization overhead (30), revocation bound (21), timetable slot bounds (89), lease/heartbeat per queue (95), lease and change-log retention (57), export row/byte limits (52), file-proxy exposure (26), audit detection SLO and checkpoint cadence (78), replay window (56). **Decided value:** Adopt each spec's stated value as a provisional planning target, never a claim: loan/return/reserve p95 <= 400 ms and catalogue page p95 <= 600 ms and <= 50 KB gzip (23); revocation propagation p99 <= 5 s and authorization overhead p95 <= 10 ms (21, 30); 2,000 slots per timetable version and 500 per request (89); file proxy 1 MiB or 30 s per boundary (26); audit checkpoint every 1,000 facts or 5 minutes, verifier every 15 minutes, detect and page within 30 minutes (78); lease durations declared per operation and measured (95, 57). Journey latency thresholds are then frozen at 1.5 x measured staging p95 (OWNER-OPS-001-JOURNEYS). Evidence that changes it: LB-24/LB-33 staging measurements recorded with the device specification.
- **OPS-ALERTING-THRESHOLDS** (DECIDED-PENDING-EVIDENCE). Alert thresholds and on-call routes introduced by specs (README item 'alert thresholds under OPS-ALERTING-001'): 03, 05, 09, 16, 23, 28, 29, 33, 36, 38, 55, 56, 63, 64, 66, 68, 73, 78, 82, 83, 86, 91, 93, 95, 96. **Decided value:** Adopt each spec's stated recommended default as the provisional threshold, routed through the OPS-ALERTING-001 stack (Checkly plus Pushover default, Better Stack fallback) to the solo on-call owner. Invariant breaches page at a threshold of one and are never tuned away: publication without consent read or public projection without PUBLISHED record (03), double open loan for one copy (23), any job_effect_duplicate_total increment (95), any admission without a capability owner or impersonation row without expires_at (82), any committed audit-write failure (03). Age/ratio alerts start at the spec defaults (for example 09: 1 h/24 h indeterminate, 10 min outbox, 2 school days untriaged; 56: provider-effect indeterminate ticket 15 min, page 4 h, payment-class 1 h; 95: pending > 10 min, 3 lease losses in 1 h, lag > 2x interval; 96: accept failures > 5 per invitation per hour or 3x trailing rate; 82: cross-scope denials > 5x trailing 7-day hourly mean, minimum 20/h; 28: > 20 denials per class in 15 min or 3x median after a generation change; 38: open uncertain handover 10 min; 63: stale cue 5 school days; 91: conflicted component 10 school days as a rule value). Evidence that changes it: alert volume and false-positive rate over staging and the 28-day observation window (only age/ratio thresholds may move; invariant pages stay at one).
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **OWNER-EXPORT-FILE-SUCCESSORS** (DECIDED). Successors to OWNER-EXPORT-001 and OWNER-FILE-001 (README), including 15 formats/scanner, 17 contract-proof classes, 23 digital resources, 33 Q7 incident attachments, 52 Q1/54 Q3 shared table, 54 Q1 immutability, 60 Q4 evidence types, 69 API-FILE-002, 73 scanner vendor, 74 Q1, 81 O-81-1. **Decided value:** No successor in release 1: no uploads, downloads, attachments, exports, report cards or tenant-facing /backup/* routes, all absent from the build. Evidence and provenance fields are typed references, not attachments (17 contract proof = typed reference class plus issuer and date; 33 incident evidence and 60 evidence = text plus typed references with custody events). A later profile may add files or exports only after (a) a named scanner/malware policy version or a written sig-v1-only risk acceptance, (b) D3-FILE ingestion finished, (c) the G-23 eTag check, (d) counsel-approved recipients and retention, and (e) its own LB-06 cells. Design for that later profile: one shared artifact store (bytes, digest, expiry, retrieval capability) with separate export and issued-document state machines referencing it (52/54); immutability by promotion to an address the issuing capability cannot write, otherwise the object stays quarantined (54 Q1); API-FILE-002 stays open for every profile until then (69). Report cards (Option B) are considered only under the OWNER-EXPORT-001 trigger.
- **O-23-3** (DECIDED). Offline library journey and digital resource files. **Decided value:** None: no offline library journey and no digital resource file handling until a profile enables files (OWNER-EXPORT-FILE-SUCCESSORS) and an offline allowlist.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


---

## Testing Strategy & Quality Gates

Every executable anchor of this feature is a Jest case in the backend. The acceptance criteria are server-boundary invariants (scope refusal, idempotency, concurrency, append-only history, no automatic consequence), and under CLAUDE.md rule 8 and ADR-006 client guards and screens are presentation controls only, so NestJS is the authoritative surface that must prove them; the graph also declares no `.test.tsx`, Playwright or Flutter test path for these tasks. A portal state or accessibility anchor would need a UI-provable criterion plus a Vitest file under `new_paths` in `features/anchors/<FEATURE-ID>.json`; none is invented here, and the screen states in the Screen Requirements section are verified by the accessibility checks below and the D4/D5 review rather than by an anchor. Pyramid and ownership by graph task:

| Layer | Graph task | What it proves | Anchor files (count of cases) |
|---|---|---|---|
| Specification trace | PRODUCT-D1-BPA-LIBRARY | every requirement and AC of this file is traceable to PRODUCT_SPEC (SPEC-CASE requirement-trace) | `requirement-trace` (10) |
| Unit: policy helper | PRODUCT-D2-BPA-LIBRARY | the nonactivating, versioned policy-input and target-contract boundary behaves per the AC without enabling any operation | `backend/src/common/graph-library-policy-helper.spec.ts` (10) |
| Unit and contract: server trust/data primitives | PRODUCT-D3-BPA-LIBRARY | DTO validation, explicit tenant/school/resource predicates, idempotency and OpenAPI contract of the server primitives | `backend/src/library/library-fines.controller.spec.ts` (2); `backend/src/library/library.controller.spec.ts` (8) |
| Integration: joined journey | PRODUCT-D4-BPA-LIBRARY | primitives compose into the admitted portal journeys with the right states and no direct provider access | `backend/src/library/library-fine-transitions.helper.spec.ts` (2); `backend/src/library/library.service.spec.ts` (8) |
| Acceptance, adverse and mutation | PRODUCT-D5-BPA-LIBRARY | the AC holds in the target environment, adverse cases are refused, and each controlling check fails when mutated | `backend/src/common/graph-library-acceptance.spec.ts` (10) |

Gates that must pass before any anchor is claimed (CLAUDE.md verification battery; no result is claimed by this spec):
- Backend authoritative run: verify `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; coverage gate 99/99/99/81 (lines/statements/functions/branches).
- Fast mirror `bash scripts/ci-local-gates.sh`, including the `tsc` gate (ts-jest is transpile-only, so type errors do not fail unit tests), lint, the god-file caps and the semgrep invariants ratchet (`bash scripts/semgrep-invariants-ratchet.sh`; the finding count may never exceed `.semgrep-baseline`).
- OpenAPI freshness: `cd backend && npm run swagger:export`; the `openapi-freshness` gate fails a PR that changes controllers or DTOs without the regenerated `backend/openapi.json`; the TypeScript and Dart projections are regenerated only by the pinned scripts.
- Portal pages touched by D4: `pnpm --filter @brightpath/portal test` (Vitest), MUI only, no direct Supabase business-data calls.
- Mutation proof for every controlling check (BP-GLOBAL-AC-012): revert the guard, watch the anchor fail, restore, watch it pass; the receipt is retained with the anchor, and no skip, mask or implementation-authored assertion is sole proof.
- Real database: migrations and RLS are exercised against a disposable PostgreSQL through the canonical runner, with the non-bypassing role used for RLS negatives and the service role used to prove the backend adds its own predicates; where the runner cannot supply it the item stays OPEN rather than being mocked.
- Load, device and network budgets: profile evidence (UX_SPEC section 9), OPEN until measured; Flutter and device tests are not applicable to the first-school profile.

Feature-specific cases D3 to D5 must contain: (1) parallel checkout of one copy (stress loop) asserting exactly one loan and one retained conflict; (2) last-seat licence races and last-copy reservation races, including an offline-origin intent arriving late; (3) idempotent replays of return, reservation cancel and reservation expiry asserting availability changes once; (4) retirement with an open loan; (5) duplicate and cross-school copy identifiers; (6) return while a fine is outstanding; (7) a loss-from-time test proving no automatic loss or fine on due-date expiry; (8) fine assessment without policy version, with a currency mismatch and over remaining headroom; (9) appeal decided by the assessor (refused) and by a role label alone (refused); (10) sibling-school borrower, copy and loan identifiers. Load: availability and overdue queries at the planning scale checked for index use; no latency figure asserted (OPEN).

---

## DevSecOps & Supply Chain

STRIDE per operation family (mitigations name the control that the anchors prove):

| Operation family | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
|---|---|---|---|---|---|---|
| Loans and returns | Borrower is a verified member of the same leaf; librarian is the verified actor | Partial unique index (one open loan per copy); compare-and-set on copy version | Transition table with intent id and actor; replay returns the same loan id | Borrowers see own loans only; reading history minimised | Pagination cap; throttled desk endpoints | Loan capability is separate from fine and loss capabilities |
| Reservations and licences | Verified borrower; licence seat bound to the borrower | Capacity enforced by transition table, not a counter | Reservation and expiry events audited | No other borrower's queue position exposed | Reservation expiry job bounded and idempotent | A reservation grants no handover and a title grants no digital right |
| Copies and catalogue | Registrar is the verified actor | Unique identifier per tenant and leaf; retirement checked against open loans | Audit of register, retire and revise | Minimised projections | Bulk import (if any) bounded and chunked | Catalogue write does not imply copy or licence write |
| Loss, fines and appeals | Assessor, reviewer and appeal decider are distinct verified principals | Fine only through the finance ledger with policy version; appends corrections | Every assessment, appeal and reversal audited with reasons | Dispute reasons visible to parties only | Fine batch jobs bounded | Role labels cannot decide appeals; fines cannot block returns or records |

OWASP API Security Top 10 (2023) mapping: API1 broken object-level authorization and API5 broken function-level authorization are answered by the explicit tenant/school/resource predicate plus capability per operation and the uniform not-found; API2 broken authentication by the ADR-005 BFF session (opaque HttpOnly cookie, CSRF contract, no provider token in browser JavaScript); API3 broken object property-level authorization by per-partition response allowlists and DTO whitelisting; API4 unrestricted resource consumption by pagination (max 100), bounded payloads and per-route throttling (limits are provisional until LB-34); API6 unrestricted access to sensitive business flows by idempotent, reviewed workflows; API7 SSRF is not applicable (no server-side fetch of caller URLs in this feature); API8 security misconfiguration by Helmet and the SECURITY_SPEC header policy; API9 improper inventory management by OpenAPI as the single operation inventory and release-profile discovery (LB-12); API10 unsafe consumption of APIs by treating any provider data as untrusted and unverified until reconciled.

Tooling and supply chain: the semgrep rules live in `.claude/semgrep/brightpath-invariants.yml` and run as a ratchet; new invariants for this feature are added there, never as one-off scripts. Secrets are never in code, fixtures or logs; provider credentials stay in custody outside this feature and rotate through the provider-custody process. This feature introduces no new third-party dependency by design; if D3 needs one, record licence, maintenance status, known CVEs and a pinned lockfile entry first, and regenerate the SBOM (once feature 80, BPB-SECURITY-KEYS-SUPPLY-CHAIN, delivers the SBOM generator; none exists in `scripts/` or `.github/workflows/` today, only `scripts/check-production-licenses.mjs`). Service roles are least-privilege: the backend `service_role` is used only through the Prisma service with explicit predicates, and no client receives a service key. A signed-release impact exists only through ADR-007: this feature adds catalogue operations that stay unlisted until the owner's trust decisions.

Dependencies: none new (barcode scanning, if ever added, is a separate decision). Semgrep: add rules that fail (a) a numeric fine/penalty constant in the library module, (b) any write to a stored availability counter outside the transition helper, and (c) a join from the fine table into return or educational-record gating code. Secrets: digital resource provider credentials, if any, stay in provider custody and never in licence rows.

---

## Code Quality & Consistency

Layering is controller -> service -> helper: controllers validate DTOs and delegate (cap 150 lines), services orchestrate (cap 200 lines), and scope predicates, transitions and policy rules live in extracted `-helper.ts` / `-guard.ts` files (uncapped); portal sources stay under 300 lines per file by extracting components and hooks. The god-files guard denies growing an over-limit file, so plan edits under the caps. Errors use the registered error envelope and codes (BP-ERROR-CONTRACT-001); ids follow BP-IDENTIFIER-CONTRACT-001. Never hand-edit generated files (`apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml`, generated OpenAPI clients); regenerate through the pinned scripts and review the whole diff. Naming follows the existing module conventions (`<module>.controller.ts`, `<module>-<concern>.helper.ts`, DTOs under `dto/` with `*.dto.spec.ts`).

Existing modules to reuse and extend (from the D3 write paths): `backend/src/library`, `backend/src/library/dto`. Reuse `common/organization-scope.helper`, `common/keyset-pagination.helper` and `common/tenant-timezone.util` rather than re-implementing scope, paging or timezone logic.

Concrete reuse: keep `library-organization-scope.helper.ts`, `library-borrower-identity.helper.ts`, `library-fine-transitions.helper.ts`, `library-return.helper.ts` (remove the hard-coded `DAILY_OVERDUE_FINE`) and `library-delete-guard.ts` as patterns; new helpers `library-custody-transition.helper.ts`, `library-availability.helper.ts` and `library-fine-policy.helper.ts` rather than growing `library-circulation.service.ts`. Portal pages under `apps/portal/src/pages/library/` split below 300 lines as they change. Money uses `Prisma.Decimal`/integer minor units with an explicit currency code; never floating point.

---

## UX Content, Design System & Accessibility

Web uses MUI v7 only (`sx` or `styled()`, no Tailwind in new code) with the portal theme tokens; native Material 3 is not in scope for the first-school profile. Information architecture follows ROUTE_CLASSIFICATION.md (admin workflows under `/portal/*`); navigation and discovery show only operations the active release profile lists, and a deep link to a disabled operation is denied by the server. Copy is plain language: every error says what happened and what to do next, never blames the user and never exposes internal ids or provider text (UX_SPEC). Required screen states for every view: loading, empty, partial, error, offline, stale, denied, conflict, success. Localisation and RTL readiness: strings externalised, no concatenated sentences, plural and gender formatting through the message system, long and multi-part names and non-Latin scripts supported, dates and numbers formatted by locale in the school timezone; the first profile ships English only (OWNER-UX-001). Responsive and low-bandwidth: usable at phone width on a current low-end Android in Chrome, no unbounded lists or images, skeletons instead of spinners that hide layout, and no feature depends on a service worker.

Accessibility checks (WCAG 2.2 AA, BP-GLOBAL-AC-008) and how they are tested: keyboard-only completion of each journey (Vitest plus manual script), accessible names, roles and live regions for status and conflict messages (testing-library queries by role), colour contrast of tokens (design token check), target size at least 48 x 48 CSS px on web and 48 dp on native (UX_SPEC section 7; the WCAG 2.2 24 x 24 px floor only as a recorded exception), focus order and focus return for dialogs, reduced motion, screen-reader pass on the primary journeys (NVDA with Chrome) recorded as profile evidence, and error identification in text rather than colour alone.

Copy examples: conflict "This copy was just taken by someone else. We kept your request so a librarian can help."; return with fine "Return recorded. This borrower also has an unpaid fine, which is separate."; overdue "Past due since 3 March" (never "lost"); appeal "You can ask for this fine to be reviewed until the date shown." The circulation desk keeps large targets and a visible offline state because desks share devices and unreliable connections.

---

## Compliance & Data Governance

Governing decisions are LB-08 (legal and privacy matrix, retention, lawful basis, rights handling) and the planning default of a standalone, staff-only, English-medium day school whose country is the owner's one outstanding fact (LB-04-FACTS). No legal period, lawful basis or cross-border conclusion is asserted here; each is a planning value for counsel. The platform principles that apply to every data class below: minimise at collection, bind to a purpose, redact from telemetry, encrypt as required, retain and delete under the approved data-class policy, and keep an audit trail of protected mutations (BP-GLOBAL-AC-007).

| Data class | Treatment |
|---|---|
| Borrower identity and loan/reading history | Personal data of learners and staff; minimised; visible to the borrower and scoped library staff; retention LB-08 (OPEN) |
| Fine and appeal records | Financial data; follow the finance retention class; disputes visible to parties |
| Loss and damage facts | Versioned; reviewer notes restricted |
| Digital licence entitlement | Business data; provider terms may constrain retention |
| Audit facts | Opaque ids and operation names |

Lawful basis and consent: school-as-controller for library administration; children's reading history needs counsel review before any profile enabling learners as borrowers (the first school profile has no learner access). Subject access and export: manual through the school; borrower ids are queryable. Cross-border: OPEN with hosting-region decision (LB-04-FACTS, LB-08). Processor obligations: Vercel and Supabase; no library-specific processor.

---

## Documentation & Support

API documentation is the generated OpenAPI/Swagger from DTO and decorator metadata (`backend/openapi.json`); every new endpoint carries summary, DTO schemas, error responses and an example. Docs to update in the same change as the code: `docs/architecture/ROUTE_CLASSIFICATION.md` for new portal routes, `docs/architecture/RBAC.md` for the capability additions, `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` only through the governed graph process, and the living reference for the feature. Release notes name the profile row and state plainly whether the operation is enabled. Training material and support routes are written only for operations the active profile enables; for the first school, nothing in this feature is enabled, so no end-user guide ships with it.

When enabled: a librarian guide (catalogue, copies, desk, returns, losses, fines, appeals) and a paper-fallback procedure for outages; until enabled, no end-user documentation ships.

---

## Blueprint Reconciliation

Normative spans: BLUEPRINT.md chapter 5 department outcome `BP-DEPT-LIBRARY-001` (catalogue, lending, reservation and loss handling; item/licence and borrower scope, offline concurrency, exact-money fine policy and appeal) and section 5.2 (Library family boundary: availability derived from versioned copy/licence, reservation and custody transitions; fines or replacements are separate exact-money ledger obligations and never block return or educational records by default).

**Resolved points**
- PRODUCT_SPEC expands the two spans into ten atomic requirements under candidate BP-CAND-0164; the owner decisions and the release profile name no library behaviour, so nothing contradicts them. The first-school profile is portal-only and online-only (section 6), hence the offline wording in BP-LIBRARY-CUSTODY-001 and BP-LIBRARY-RESERVE-001 binds only a profile that names an offline library journey. Resolved: the server-side one-valid-transition guarantee is testable now; the offline queue behaviour is conditional.
- The Blueprint says nothing about the live module; the live design (counters, auto-fine) is a gap against the spans, not a spec source.

**Contradictions between the live code and the Blueprint spans**
- Availability is a stored counter (`available_copies`), while 5.2 requires availability derived from versioned transitions.
- The return transaction creates a fine from a hard-coded daily amount, while 5.2 requires fines to be separate exact-money ledger obligations under policy, and BP-LIBRARY-FINE-ASSESS-001 requires currency, policy version and headroom binding.
- No loss record, appeal record or licence concept exists, while the requirements need all three.

**OPEN items**
- OPEN (decision id `DECISION::BP-LIBRARY-FINE-ASSESS-001`): fine policy values are school policy not yet decided (LB-07).
- OPEN (decision id `DECISION::BP-LIBRARY-CUSTODY-001`): whether and when a profile names an offline library journey.
- OPEN (decision id `DECISION::BP-LIBRARY-LICENCE-REGISTER-001`): the licence entitlement model (seat-based versus time-based) and provider terms are not decided.

### Source candidates and spans (from BLUEPRINT_RECONCILIATION.json)

| Candidate | Outcome | Disposition | Carried by |
|---|---|---|---|
| `BP-CAND-0164` | Library custody changes remain consistent under offline races. | ACCEPTED | BP-LIBRARY-CATALOGUE-001 (FR-011), BP-LIBRARY-COPY-REGISTER-001 (FR-012), BP-LIBRARY-CUSTODY-001 (FR-013), BP-LIBRARY-FINE-APPEAL-001 (FR-014), BP-LIBRARY-FINE-ASSESS-001 (FR-015), BP-LIBRARY-LICENCE-REGISTER-001 (FR-016), BP-LIBRARY-LOAN-001 (FR-017), BP-LIBRARY-LOSS-001 (FR-018), BP-LIBRARY-RESERVE-001 (FR-019), BP-LIBRARY-RETURN-001 (FR-020) |

| Span | BLUEPRINT.md location | Classification | Excerpt | Candidate |
|---|---|---|---|---|
| `BP-SPAN-0264` | ## 4.10 Authentication Security Controls > # 5. Candidate Department Outcomes | NORMATIVE | \| `BP-DEPT-LIBRARY-001` \| Catalogue, lending, reservation and loss handling \| Item/licence and borrower scope, offline concurrency, exact-money fine policy and appeal \| | `BP-CAND-0164` |
| `BP-SPAN-0276` | ## 5.1 Shared candidate contract > ## 5.2 Family-specific safety boundaries | NORMATIVE | - **Library:** availability is derived from versioned copy/licence, reservation and custody transitions. Fines or replacements are separate exact-money ledger obligations and never block return or educational records by default. | `BP-CAND-0164` |

### Requirement decisions (from BLUEPRINT_REQUIREMENT_DECISIONS.json)

| Requirement | Decision id | Disposition | Register parent | Source refs | Candidates |
|---|---|---|---|---|---|
| `BP-LIBRARY-CATALOGUE-001` | `DECISION::BP-LIBRARY-CATALOGUE-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-COPY-REGISTER-001` | `DECISION::BP-LIBRARY-COPY-REGISTER-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-CUSTODY-001` | `DECISION::BP-LIBRARY-CUSTODY-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-FINE-APPEAL-001` | `DECISION::BP-LIBRARY-FINE-APPEAL-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-FINE-ASSESS-001` | `DECISION::BP-LIBRARY-FINE-ASSESS-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-LICENCE-REGISTER-001` | `DECISION::BP-LIBRARY-LICENCE-REGISTER-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-LOAN-001` | `DECISION::BP-LIBRARY-LOAN-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-LOSS-001` | `DECISION::BP-LIBRARY-LOSS-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-RESERVE-001` | `DECISION::BP-LIBRARY-RESERVE-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |
| `BP-LIBRARY-RETURN-001` | `DECISION::BP-LIBRARY-RETURN-001` | APPROVED_REQUIREMENT | NONE | BLUEPRINT.md§5\|BLUEPRINT.md#BP-CAND-0164 | BP-CAND-0164 |

Every decision above carries `implementation_approval: false`, `activation_approval: false` and `canonical_blueprint_admission: false`; none selects a policy value, provider, threshold or profile. Draft status of this file follows from that.

---

## Acceptance Criteria (Gherkin)

### US-23.1 — Catalogue titles independently of copies and licences

#### Scenario: Changing bibliographic metadata creates no available physical copy or licence (BP-LIBRARY-CATALOGUE-AC-001)
*   **Given** a librarian at leaf school S1 and a title with one physical copy on loan and one active reservation
*   **And** the operation or boundary of `BP-LIBRARY-CATALOGUE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: create or revise a library title/catalogue entry independently of copy, licence and loan state
*   **Then** changing bibliographic metadata creates no available physical copy or licence and preserves references from existing loans and reservations

---

### US-23.2 — Register and retire scoped physical copies with custody history

#### Scenario: Duplicated copy identifiers or wrong-school acquisition cannot inflate availability (BP-LIBRARY-COPY-REGISTER-AC-001)
*   **Given** a librarian at S1, a registered copy with identifier C-001, and a sibling school S2 in the same tenant
*   **And** the operation or boundary of `BP-LIBRARY-COPY-REGISTER-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: register or retire an individually scoped physical library copy with versioned custody and condition
*   **Then** duplicated copy identifiers or wrong-school acquisition cannot inflate availability
*   **And** retirement preserves loan/loss history and does not silently close an outstanding loan

---

### US-23.3 — Register digital licences under their exact entitlement

#### Scenario: A catalogue title or physical copy cannot imply digital use rights (BP-LIBRARY-LICENCE-REGISTER-AC-001)
*   **Given** a title with a physical copy but no licence, and a licence with two concurrent seats and an expiry date
*   **And** the operation or boundary of `BP-LIBRARY-LICENCE-REGISTER-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: register or change a digital resource licence under its exact entitlement, concurrency and expiry contract
*   **Then** A catalogue title or physical copy cannot imply digital use rights
*   **And** expired or exhausted concurrent licence capacity denies new access while preserving required return/reconciliation

---

### US-23.4 — Reserve a copy or licence allocation without a handover

#### Scenario: Two offline devices cannot both acquire the last reservation on sync (BP-LIBRARY-RESERVE-AC-001)
*   **Given** the last available copy at S1, two eligible borrowers whose devices each queued a reservation for it while offline and now synchronise, and a reservation whose expiry and cancel are replayed
*   **And** the operation or boundary of `BP-LIBRARY-RESERVE-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: reserve one eligible library copy or licence allocation with concurrent capacity protection
*   **Then** two offline devices cannot both acquire the last reservation on sync
*   **And** expiry/cancel replay releases capacity once and a reservation is not a loan or physical handover

---

### US-23.5 — Lend a copy and keep custody consistent under races

#### Scenario: Concurrent checkout cannot loan the same copy twice (BP-LIBRARY-LOAN-AC-001)
*   **Given** an available copy at S1, an eligible borrower, and two checkout terminals
*   **And** the operation or boundary of `BP-LIBRARY-LOAN-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: commit one authorized borrower/copy loan against current availability and custody evidence
*   **Then** concurrent checkout cannot loan the same copy twice
*   **And** wrong borrower/school, stale reservation and licence mismatch refuse, while delayed acknowledgement resolves the same loan identity

#### Scenario: Two offline borrowers claim the same copy/licence: reconciliation permits one valid custody transition (BP-LIBRARY-CUSTODY-AC-001)
*   **Given** an available copy and a licence seat at S1, two eligible borrowers whose devices each queued a claim for it while offline (for a profile that names an offline library journey), and both devices now synchronising
*   **And** the operation or boundary of `BP-LIBRARY-CUSTODY-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the controlled boundary is exercised, including by operations outside the granted capability set (outcome under test: library custody changes remain consistent under offline races)
*   **Then** two offline borrowers claim the same copy/licence: reconciliation permits one valid custody transition and preserves the conflict
*   **And** return remains possible without automatic fine or educational-record block

---

### US-23.6 — Record returns independently of fines and debt

#### Scenario: An outstanding fine cannot block recording a physical return (BP-LIBRARY-RETURN-AC-001)
*   **Given** a borrower with an outstanding fine and a copy on loan
*   **And** the operation or boundary of `BP-LIBRARY-RETURN-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record a library return independently of fine payment or borrower debt
*   **Then** an outstanding fine cannot block recording a physical return
*   **And** duplicate return releases availability once, preserves the loan history and exposes disputed condition separately

---

### US-23.7 — Record and review lost or damaged resources as versioned custody facts

#### Scenario: A due-date expiry or unrecorded return cannot automatically establish loss or culpability (BP-LIBRARY-LOSS-AC-001)
*   **Given** an overdue loan, a librarian and a distinct reviewer
*   **And** the operation or boundary of `BP-LIBRARY-LOSS-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record and review a lost/damaged library resource as a versioned custody fact
*   **Then** A due-date expiry or unrecorded return cannot automatically establish loss or culpability
*   **And** investigation/correction preserves prior custody evidence and separate financial policy

---

### US-23.8 — Assess library fines under approved policy and resolve appeals

#### Scenario: A loss record cannot directly mutate balance (BP-LIBRARY-FINE-ASSESS-AC-001)
*   **Given** an approved fine policy version in the school currency, a recorded loss and a borrower with appeal standing
*   **And** the operation or boundary of `BP-LIBRARY-FINE-ASSESS-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: assess one exact library fine or replacement obligation only under approved policy and appeal rights
*   **Then** A loss record cannot directly mutate balance
*   **And** currency, policy version, eligible source and remaining headroom are bound and the obligation never blocks return or educational records by default

#### Scenario: A timely appeal preserves disputed value and notice under actual policy (BP-LIBRARY-FINE-APPEAL-AC-001)
*   **Given** an assessed fine obligation under an approved policy version in the school currency, a borrower with appeal standing inside the policy window, and a distinct authorized reviewer
*   **And** the operation or boundary of `BP-LIBRARY-FINE-APPEAL-001` is admitted by the approved release profile, and the actor's authority, tenant, school and resource scope are resolved by the server
*   **When** the actor performs the operation: record and resolve a library fine dispute through a reasoned authorized review
*   **Then** A timely appeal preserves disputed value and notice under actual policy
*   **And** reversal/correction appends financial facts and a role label or report category cannot decide the outcome

---

## Test Coverage Map

One row per `ac_map` entry of every graph task; machine-readable twin: `features/anchors/BPA-LIBRARY.json`. D1 rows prove the specification trace; D2 the nonactivating policy-input and target-contract boundary; D3 the server trust/data primitive; D4 the joined journey across admitted surfaces; D5 target acceptance, adverse cases, mutation and recovery evidence.

| Scenario | Task | Requirement | AC | Executable anchor |
|---|---|---|---|---|
| US-23.1 Changing bibliographic metadata creates no available physical copy or licence | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-CATALOGUE-001 | BP-LIBRARY-CATALOGUE-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.2 Duplicated copy identifiers or wrong-school acquisition cannot inflate availability | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-COPY-REGISTER-001 | BP-LIBRARY-COPY-REGISTER-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.5 Two offline borrowers claim the same copy/licence: reconciliation permits one valid custody transition | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-CUSTODY-001 | BP-LIBRARY-CUSTODY-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.8 A timely appeal preserves disputed value and notice under actual policy | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-FINE-APPEAL-001 | BP-LIBRARY-FINE-APPEAL-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.8 A loss record cannot directly mutate balance | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-FINE-ASSESS-001 | BP-LIBRARY-FINE-ASSESS-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.3 A catalogue title or physical copy cannot imply digital use rights | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-LICENCE-REGISTER-001 | BP-LIBRARY-LICENCE-REGISTER-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.5 Concurrent checkout cannot loan the same copy twice | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-LOAN-001 | BP-LIBRARY-LOAN-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.7 A due-date expiry or unrecorded return cannot automatically establish loss or culpability | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-LOSS-001 | BP-LIBRARY-LOSS-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.4 Two offline devices cannot both acquire the last reservation on sync | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-RESERVE-001 | BP-LIBRARY-RESERVE-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.6 An outstanding fine cannot block recording a physical return | PRODUCT-D1-BPA-LIBRARY | BP-LIBRARY-RETURN-001 | BP-LIBRARY-RETURN-AC-001 | `SPEC-CASE requirement-trace` |
| US-23.1 Changing bibliographic metadata creates no available physical copy or licence | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-CATALOGUE-001 | BP-LIBRARY-CATALOGUE-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy` |
| US-23.2 Duplicated copy identifiers or wrong-school acquisition cannot inflate availability | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-COPY-REGISTER-001 | BP-LIBRARY-COPY-REGISTER-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot` |
| US-23.5 Two offline borrowers claim the same copy/licence: reconciliation permits one valid custody transition | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-CUSTODY-001 | BP-LIBRARY-CUSTODY-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation` |
| US-23.8 A timely appeal preserves disputed value and notice under actual policy | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-FINE-APPEAL-001 | BP-LIBRARY-FINE-APPEAL-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value` |
| US-23.8 A loss record cannot directly mutate balance | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-FINE-ASSESS-001 | BP-LIBRARY-FINE-ASSESS-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance` |
| US-23.3 A catalogue title or physical copy cannot imply digital use rights | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-LICENCE-REGISTER-001 | BP-LIBRARY-LICENCE-REGISTER-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights` |
| US-23.5 Concurrent checkout cannot loan the same copy twice | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-LOAN-001 | BP-LIBRARY-LOAN-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice` |
| US-23.7 A due-date expiry or unrecorded return cannot automatically establish loss or culpability | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-LOSS-001 | BP-LIBRARY-LOSS-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish` |
| US-23.4 Two offline devices cannot both acquire the last reservation on sync | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-RESERVE-001 | BP-LIBRARY-RESERVE-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync` |
| US-23.6 An outstanding fine cannot block recording a physical return | PRODUCT-D2-BPA-LIBRARY | BP-LIBRARY-RETURN-001 | BP-LIBRARY-RETURN-AC-001 | `JEST-CASE backend/src/common/graph-library-policy-helper.spec.ts::Library policy helper BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return` |
| US-23.1 Changing bibliographic metadata creates no available physical copy or licence | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-CATALOGUE-001 | BP-LIBRARY-CATALOGUE-AC-001 | `JEST-CASE backend/src/library/library.controller.spec.ts::Library D3 server primitive BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy` |
| US-23.2 Duplicated copy identifiers or wrong-school acquisition cannot inflate availability | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-COPY-REGISTER-001 | BP-LIBRARY-COPY-REGISTER-AC-001 | `JEST-CASE backend/src/library/library.controller.spec.ts::Library D3 server primitive BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot` |
| US-23.5 Two offline borrowers claim the same copy/licence: reconciliation permits one valid custody transition | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-CUSTODY-001 | BP-LIBRARY-CUSTODY-AC-001 | `JEST-CASE backend/src/library/library.controller.spec.ts::Library D3 server primitive BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation` |
| US-23.8 A timely appeal preserves disputed value and notice under actual policy | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-FINE-APPEAL-001 | BP-LIBRARY-FINE-APPEAL-AC-001 | `JEST-CASE backend/src/library/library-fines.controller.spec.ts::Library D3 server primitive BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value` |
| US-23.8 A loss record cannot directly mutate balance | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-FINE-ASSESS-001 | BP-LIBRARY-FINE-ASSESS-AC-001 | `JEST-CASE backend/src/library/library-fines.controller.spec.ts::Library D3 server primitive BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance` |
| US-23.3 A catalogue title or physical copy cannot imply digital use rights | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-LICENCE-REGISTER-001 | BP-LIBRARY-LICENCE-REGISTER-AC-001 | `JEST-CASE backend/src/library/library.controller.spec.ts::Library D3 server primitive BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights` |
| US-23.5 Concurrent checkout cannot loan the same copy twice | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-LOAN-001 | BP-LIBRARY-LOAN-AC-001 | `JEST-CASE backend/src/library/library.controller.spec.ts::Library D3 server primitive BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice` |
| US-23.7 A due-date expiry or unrecorded return cannot automatically establish loss or culpability | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-LOSS-001 | BP-LIBRARY-LOSS-AC-001 | `JEST-CASE backend/src/library/library.controller.spec.ts::Library D3 server primitive BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish` |
| US-23.4 Two offline devices cannot both acquire the last reservation on sync | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-RESERVE-001 | BP-LIBRARY-RESERVE-AC-001 | `JEST-CASE backend/src/library/library.controller.spec.ts::Library D3 server primitive BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync` |
| US-23.6 An outstanding fine cannot block recording a physical return | PRODUCT-D3-BPA-LIBRARY | BP-LIBRARY-RETURN-001 | BP-LIBRARY-RETURN-AC-001 | `JEST-CASE backend/src/library/library.controller.spec.ts::Library D3 server primitive BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return` |
| US-23.1 Changing bibliographic metadata creates no available physical copy or licence | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-CATALOGUE-001 | BP-LIBRARY-CATALOGUE-AC-001 | `JEST-CASE backend/src/library/library.service.spec.ts::Library D4 joined journey BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy` |
| US-23.2 Duplicated copy identifiers or wrong-school acquisition cannot inflate availability | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-COPY-REGISTER-001 | BP-LIBRARY-COPY-REGISTER-AC-001 | `JEST-CASE backend/src/library/library.service.spec.ts::Library D4 joined journey BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot` |
| US-23.5 Two offline borrowers claim the same copy/licence: reconciliation permits one valid custody transition | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-CUSTODY-001 | BP-LIBRARY-CUSTODY-AC-001 | `JEST-CASE backend/src/library/library.service.spec.ts::Library D4 joined journey BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation` |
| US-23.8 A timely appeal preserves disputed value and notice under actual policy | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-FINE-APPEAL-001 | BP-LIBRARY-FINE-APPEAL-AC-001 | `JEST-CASE backend/src/library/library-fine-transitions.helper.spec.ts::Library D4 joined journey BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value` |
| US-23.8 A loss record cannot directly mutate balance | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-FINE-ASSESS-001 | BP-LIBRARY-FINE-ASSESS-AC-001 | `JEST-CASE backend/src/library/library-fine-transitions.helper.spec.ts::Library D4 joined journey BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance` |
| US-23.3 A catalogue title or physical copy cannot imply digital use rights | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-LICENCE-REGISTER-001 | BP-LIBRARY-LICENCE-REGISTER-AC-001 | `JEST-CASE backend/src/library/library.service.spec.ts::Library D4 joined journey BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights` |
| US-23.5 Concurrent checkout cannot loan the same copy twice | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-LOAN-001 | BP-LIBRARY-LOAN-AC-001 | `JEST-CASE backend/src/library/library.service.spec.ts::Library D4 joined journey BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice` |
| US-23.7 A due-date expiry or unrecorded return cannot automatically establish loss or culpability | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-LOSS-001 | BP-LIBRARY-LOSS-AC-001 | `JEST-CASE backend/src/library/library.service.spec.ts::Library D4 joined journey BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish` |
| US-23.4 Two offline devices cannot both acquire the last reservation on sync | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-RESERVE-001 | BP-LIBRARY-RESERVE-AC-001 | `JEST-CASE backend/src/library/library.service.spec.ts::Library D4 joined journey BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync` |
| US-23.6 An outstanding fine cannot block recording a physical return | PRODUCT-D4-BPA-LIBRARY | BP-LIBRARY-RETURN-001 | BP-LIBRARY-RETURN-AC-001 | `JEST-CASE backend/src/library/library.service.spec.ts::Library D4 joined journey BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return` |
| US-23.1 Changing bibliographic metadata creates no available physical copy or licence | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-CATALOGUE-001 | BP-LIBRARY-CATALOGUE-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy` |
| US-23.2 Duplicated copy identifiers or wrong-school acquisition cannot inflate availability | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-COPY-REGISTER-001 | BP-LIBRARY-COPY-REGISTER-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot` |
| US-23.5 Two offline borrowers claim the same copy/licence: reconciliation permits one valid custody transition | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-CUSTODY-001 | BP-LIBRARY-CUSTODY-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation` |
| US-23.8 A timely appeal preserves disputed value and notice under actual policy | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-FINE-APPEAL-001 | BP-LIBRARY-FINE-APPEAL-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value` |
| US-23.8 A loss record cannot directly mutate balance | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-FINE-ASSESS-001 | BP-LIBRARY-FINE-ASSESS-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance` |
| US-23.3 A catalogue title or physical copy cannot imply digital use rights | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-LICENCE-REGISTER-001 | BP-LIBRARY-LICENCE-REGISTER-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights` |
| US-23.5 Concurrent checkout cannot loan the same copy twice | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-LOAN-001 | BP-LIBRARY-LOAN-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice` |
| US-23.7 A due-date expiry or unrecorded return cannot automatically establish loss or culpability | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-LOSS-001 | BP-LIBRARY-LOSS-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish` |
| US-23.4 Two offline devices cannot both acquire the last reservation on sync | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-RESERVE-001 | BP-LIBRARY-RESERVE-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync` |
| US-23.6 An outstanding fine cannot block recording a physical return | PRODUCT-D5-BPA-LIBRARY | BP-LIBRARY-RETURN-001 | BP-LIBRARY-RETURN-AC-001 | `JEST-CASE backend/src/common/graph-library-acceptance.spec.ts::Library acceptance BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return` |

---

## Agent implementation request

Copy when asking an agent to implement this feature (`@` this file):

```text
Implement feature 23 (BPA-LIBRARY) from @features/feature-23-library.md on branch `feature/23-library`.
Work strictly layer by layer, one graph task at a time, and only after the previous task's evidence is retained:
  D1 PRODUCT-D1-BPA-LIBRARY: keep the requirement trace (SPEC-CASE requirement-trace) true; do not edit requirements to fit code.
  D2 PRODUCT-D2-BPA-LIBRARY: add the nonactivating policy helper and its spec at backend/src/common/graph-library-policy-helper.spec.ts; it enables no operation and carries no secret, provider or tenant value.
  D3 PRODUCT-D3-BPA-LIBRARY: implement the server-side trust/data primitives behind NestJS DTOs with explicit tenant plus school/resource predicates; regenerate OpenAPI and the TypeScript and Dart client projections through the pinned scripts only.
  D4 PRODUCT-D4-BPA-LIBRARY: compose the D3 primitives into the portal journeys named under Screen Requirements (MUI, same-origin /api BFF); no direct Supabase business-data calls.
  D5 PRODUCT-D5-BPA-LIBRARY: write the acceptance, adverse-case and mutation proofs at backend/src/common/graph-library-acceptance.spec.ts and retain environment evidence; infer no deployment or production success.
Map every Gherkin scenario to its Test Coverage Map anchor and make each anchor a real, passing case in its canonical check (backend: node scripts/canonical-backend-verification.mjs run, then check, with the Docker daemon verified first).
Respect the god-file caps (service <= 200 lines, controller <= 150) by extracting -helper.ts files; never hand-edit generated files; every schema change is a migration with RLS and tenant_id.
Do not implement behavior not in this spec. Where this spec says OPEN, stop and record the owner decision instead of choosing a value.
```

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPA-LIBRARY.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPA-LIBRARY`: `backend/src/library/library.helper.ts`

---

## Definition of Done

- [ ] every anchor implemented and passing in its canonical check
- [ ] migrations applied and reversible; OpenAPI + generated clients regenerated
- [ ] isolation / authorization negative tests pass
- [ ] UX states + accessibility verified; docs and living reference updated
- [ ] graph product completion recorded; release-profile status updated
- [ ] all 21 functional requirements (FR-001..FR-021) and Success Criteria SC-001..SC-005 satisfied
- [ ] route-inventory test proves the legacy `/library/fines/:id/pay`, `/library/fines/:id/waive` and auto-fining `/library/return/:borrowingId` paths are absent or re-pointed to the ledger/appeal operations (FR-021)
- [ ] Test Coverage Map complete: 50 anchors across the five graph tasks in `features/anchors/BPA-LIBRARY.json`, none renamed or weakened to pass
- [ ] a parallel-checkout stress loop yields exactly one loan and one retained conflict, and replays of return, reservation cancel and expiry change availability exactly once
- [ ] the unconditional daily fine constant is removed from the library module and the gate that searches for it fails when it is reintroduced
- [ ] every fine and replacement amount carries an explicit currency and exact minor units, and a mixed-currency attempt is refused
- [ ] all ten rows are absent from navigation, OpenAPI discovery and the SDK under FIRST_SCHOOL_PORTAL_V1 with a denial proof

---

## Out of Scope

- Learner membership and identity (see [Feature 22 — Learner membership](feature-22-learner-membership.md)).
- The money ledger itself, receipts and corrections (see [Feature 19 — Finance collection](feature-19-finance-collection.md) and [Feature 18 — Finance adjustments](feature-18-finance-adjustments.md)); this feature only creates obligations through that ledger.
- Interlibrary loans, acquisitions and purchasing workflows, stock-taking and barcode/RFID hardware integration.
- Digital content hosting, DRM and publisher integrations; only the licence entitlement record is in scope.
- Native-app circulation, push reminders and offline queueing for the first-school profile (no admitted profile).
- Learning management resources and course reading lists (separate LMS features).

---

## Release Status

Profile positions come from `PRODUCT_REQUIREMENT_REGISTER.csv` and `FIRST_SCHOOL_PORTAL_V1.md` (itself a DRAFT, unapproved proposal). Nothing in this table enables an operation; enabling needs the ADR-007 envelope and the owner's trust decisions.

| Requirement | Register profile | Record kind | FIRST_SCHOOL_PORTAL_V1 position |
|---|---|---|---|
| `BP-LIBRARY-CATALOGUE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-COPY-REGISTER-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-CUSTODY-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | CONTROL_PREREQUISITE | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-FINE-APPEAL-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-FINE-ASSESS-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-LICENCE-REGISTER-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-LOAN-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-LOSS-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-RESERVE-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |
| `BP-LIBRARY-RETURN-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED | ATOMIC_REQUIREMENT | Not listed: disabled (no reachable success path, BP-RELEASE-AC-001) |

**FIRST_SCHOOL_PORTAL_V1:** none of the ten library rows is in list A, B or C; all are disabled and unreachable for the first school. Library circulation during the controlled release stays outside the product.

**Waiting on owner decisions:** LB-07 (school policy values for fines and loan periods), LB-08 (reading-history retention), OWNER-FILE-001 (digital resource files), any future offline-profile decision.

**Post-launch rows:** all ten. Suggested order: catalogue, copy register, loan, return, reserve, custody (offline), licence, loss, fine assess, fine appeal.

**Global-criterion applicability (BP-GLOBAL-AC-013).** Register cells read on 2026-10-09 from `PRODUCT_REQUIREMENT_REGISTER.csv`: `BP-LIBRARY-CATALOGUE-001`, `BP-LIBRARY-COPY-REGISTER-001`, `BP-LIBRARY-CUSTODY-001`, `BP-LIBRARY-FINE-APPEAL-001`, `BP-LIBRARY-FINE-ASSESS-001`, `BP-LIBRARY-LICENCE-REGISTER-001`, `BP-LIBRARY-LOAN-001`, `BP-LIBRARY-LOSS-001`, `BP-LIBRARY-RESERVE-001`, `BP-LIBRARY-RETURN-001` (FULL_SCOPE_PROPOSAL_UNAPPROVED): PENDING cells BP-GLOBAL-AC-001, 002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012. A `PENDING` cell blocks activation of its row in any profile. Before a profile may enable a row of this feature, every PENDING cell of that row MUST be resolved to `APPLIES` with the evidence named in this spec or to `N/A:<decision-receipt-ref>` (for example an RG-* receipt group of OWNER_DECISIONS_2026-10-07, effective only once TRUST-R2 has landed); a bare `N/A`, a family-level inheritance or an omitted cell is not acceptable. This spec does not resolve any cell; the register changes only through the governed rebind.

**Activation blockers from the register (generated).** 10 of the 10 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only for the rows a release profile enables, and only after the evidence below exists; this file is a Draft control hypothesis, not an approval (every governing decision carries `implementation_approval: false`).

### 1. Specification integrity

Evidence that this file is the correct, current, complete-enough expression of the outcome: it traces 10 PRODUCT_SPEC requirements and 10 acceptance criteria (each cited by id in Functional Requirements, Gherkin and the Test Coverage Map) to 1 accepted Blueprint candidates and 2 normative Blueprint spans (Blueprint Reconciliation), to the release-profile position of every row (Release Status) and to the owner decisions named under Related. Facts cite their source; assumptions are labelled under Assumptions; every material unknown is an OPEN item with a decision id or an owner and due date (Dependencies, Risks & Open Questions), and none is resolved by invention.

Evidence that would prove this specification wrong (falsifiers; any one returns the work to the earliest affected phase and repairs the clause before code or tests are made green against it):

1. An observed school library has no copy-level identification (shared stock counted by quantity): the copy-register requirement would need a counted-stock variant that still derives availability from transitions.
2. The school's written policy charges no fines or treats loss as always a finance matter: fine assessment becomes an optional row; the return and loss independence still holds.
3. A profile names an offline library journey and measurement shows the allowlisted operation set is insufficient: the custody and reserve requirements would need explicit conflict-resolution UX before native work.
4. Counsel finds that children's reading history cannot be retained per loan: the loan record would need a retention shorter than the audit class and an anonymised statistics projection.
5. Digital licences in practice are time-based rather than seat-based: the licence entitlement model would need a second variant.

### 2. Implementation conformance

Chain per requirement: requirement -> acceptance criteria -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control. Detection is the anchor set plus the production signals; containment is the release-profile gate (no row is reachable unless a profile names it), the per-feature flag and the server-side kill switch; reversal is the expand/contract rollback or forward-recovery path in Rollout, Migration & Feature Flags.

| Requirement | ACs | Decision | Implementation boundary (graph tasks) | Independent evidence (D5 acceptance anchors) | Production signal | Recovery control |
|---|---|---|---|---|---|---|
| `BP-LIBRARY-CATALOGUE-001` | 1 | `DECISION::BP-LIBRARY-CATALOGUE-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | operation outcome counter and authorization-denial counter (Observability & Operations) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-COPY-REGISTER-001` | 1 | `DECISION::BP-LIBRARY-COPY-REGISTER-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | operation outcome counter and authorization-denial counter (Observability & Operations) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-CUSTODY-001` | 1 | `DECISION::BP-LIBRARY-CUSTODY-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | oldest unreconciled conflict age | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-FINE-APPEAL-001` | 1 | `DECISION::BP-LIBRARY-FINE-APPEAL-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | `library.appeal.filed\|decided\|reversed` | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-FINE-ASSESS-001` | 1 | `DECISION::BP-LIBRARY-FINE-ASSESS-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | outstanding obligations by age | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-LICENCE-REGISTER-001` | 1 | `DECISION::BP-LIBRARY-LICENCE-REGISTER-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | operation outcome counter and authorization-denial counter (Observability & Operations) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-LOAN-001` | 1 | `DECISION::BP-LIBRARY-LOAN-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | `library.loan.committed\|conflicted` counters | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-LOSS-001` | 1 | `DECISION::BP-LIBRARY-LOSS-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | operation outcome counter and authorization-denial counter (Observability & Operations) | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-RESERVE-001` | 1 | `DECISION::BP-LIBRARY-RESERVE-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | `library.reservation.created\|expired\|conflicted` | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |
| `BP-LIBRARY-RETURN-001` | 1 | `DECISION::BP-LIBRARY-RETURN-001` | PRODUCT-D2..D5-BPA-LIBRARY | `backend/src/common/graph-library-acceptance.spec.ts` | `library.return.recorded\|duplicate` counters | idempotent retry, append-only correction, flag/kill switch (Failure Modes & Recovery) |

A check counts as evidence only if it exercises the authoritative NestJS boundary, can fail (mutation proof, BP-GLOBAL-AC-012), and is bound to the exact tree and environment claimed; a green unit test, a contained release guard or a dormant route is not conformance evidence for the code behind it.

### 3. Completion path

- **IMPLEMENTED**: code written for D2 to D4; verification may still be open.
- **VERIFIED**: every anchor in the Test Coverage Map is green on the exact tree through the canonical backend battery.
- **CODE-CONVERGED**: the frozen zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H; this proves repository convergence only.
- **RELEASE-READY**: exact artifact, migration, configuration, recovery, security and operational evidence ready for promotion under a named profile.
- **PRODUCTION-COMPLETE**: deployed, the critical journeys below and their SLO signals healthy through the observation window, follow-ups owned.
- **FIXED-NOT-LIVE**: repository work verified but a declared owner action (profile approval, counsel matrix, provider decision, deployment) remains; it is never called deployed or closed, and each such item has a named owner in Open Questions.

Critical journeys that define completion for this feature:

- Librarian registers a copy, lends it to an eligible borrower and records its return; availability is derived and correct at every step.
- Two terminals race for the last copy; exactly one loan results and the conflict is visible.
- A borrower with an unpaid fine returns a copy successfully.
- A fine is assessed under an approved policy version, appealed in time and reversed by an appended correction.

Observation window, SLO thresholds and the on-call owner are profile evidence and stay OPEN until the owner sets them (OWNER-OPS-001); no number is claimed here.

Reachability: no library row is in FIRST_SCHOOL_PORTAL_V1 lists A, B or C, so the module stays dark for the first school and cannot be PRODUCTION-COMPLETE there. The live `library` module is admitted code; its counters and fixed fine constant are in audit scope and are not conformance evidence. FIXED-NOT-LIVE items and owners: fine policy values (owner, LB-07), retention (counsel, LB-08), offline-profile decision (owner), digital-resource file handling (owner, OWNER-FILE-001).

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
