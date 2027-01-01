# Feature: Transcript, GPA and Academic Standing (versioned scales and rules, deterministic projections, signed official issuance, separated recognition and standing)

**Feature ID:** 90
**BrightPath feature:** BPB-TRANSCRIPT-GPA
**Branch pattern:** `feature/90-transcript-gpa`
**Status:** Draft
**Created:** 2026-10-09
**Input:** An institution that has configured its own grading scale, GPA rule, issuer schema and disclosure policy can compute deterministic content-addressed GPA projections from frozen published results, issue minimized official transcripts as signed exact bytes to authorized recipients, and keep recognition and academic standing as separate, reasoned, appealable decisions; an institution without those rules gets no inferred scale, fee or authority.
**Graph tasks:** PRODUCT-D1-BPB-TRANSCRIPT-GPA (spec) · PRODUCT-D2..D5-BPB-TRANSCRIPT-GPA (implementation)
**Depends on:** Graph `requires` (generated from `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`; a named D3 must be proved first): [feature-01](feature-01-academic-publication.md) `PRODUCT-D3-BPA-ACADEMIC-PUBLICATION` (before this feature's D3, D4 and D5); [feature-15](feature-15-durable-process.md) `PRODUCT-D3-BPA-DURABLE-PROCESS` (before this feature's D4/D5); [feature-52](feature-52-api-cohort-export.md) `PRODUCT-D3-BPB-API-COHORT-EXPORT` (before this feature's D3, D4 and D5); [feature-83](feature-83-security-privacy-telemetry.md) `PRODUCT-D3-BPB-SECURITY-PRIVACY-TELEMETRY` (before this feature's D4/D5); always GRAPH-SETUP, BLUEPRINT-SEMANTICS and this feature's own D1 to D2 to D3 chain. Functional context (informative, not graph edges): [feature-94](feature-94-workflow-contract.md) (transition contract, identifiers); [feature-95](feature-95-workflow-files-offline-jobs.md) (leases for snapshot and issuance jobs); [feature-96](feature-96-workflow-identity-enrolment.md) (learner membership); [feature-91](feature-91-tvet-competency.md) and [feature-92](feature-92-tvet-placement.md) (competency award and placement outcome projections that may feed a transcript); BPA-ACADEMIC-PUBLICATION (published result versions), BPB-TERTIARY-REGISTRATION and BPB-TERTIARY-EXAMINATION (courses, credits, results), BPB-API-FILE-ISSUANCE (document issuance and short-lived capabilities), BPA-RECORD-BOUNDARIES and BPB-SECURITY-KEYS-SUPPLY-CHAIN (issuer keys).
**Related:** PRODUCT_SPEC `BP-BLUEPRINT-0579-001` .. `0591-001` and `0594-001` (nonterminal candidate `BP-TRANSCRIPT-001`), `BP-GRADE-PUBLISH-001`, `BP-REPORT-CARD-ISSUE-001`, `BP-PAYMENT-*` rows for fees; BLUEPRINT.md section 21 (lines 5262-5487) and 17.8/17.12; FIRST_SCHOOL_PORTAL_V1 section 5 ("Transcripts, GPA, competency records" not collected; report cards and exports disabled); owner decisions LB-07-ACADEMIC (no scale, weight, rounding rule, pass mark ever invented), OWNER-EXPORT-001, OWNER-FILE-001, LB-08; ADR-006, ADR-007; `INV-MONEY-002`, `INV-TRUTH-004`, `INV-VERIFY-013`.

---

## User Stories

### US-90.1: Infer no grading, transcript or fee authority
**As a** registrar and platform security reviewer  
**I want to** an institution without transcript issuer, grading or fee rules to get no inferred 4.0 scale, fee or official-transcript authority  
**So that** nothing official can be produced from a default that the institution never approved

**Priority:** P1  
**Independent test:** Load a tenant with no grading scale, GPA rule, issuer or fee configuration: scale, GPA and official issuance endpoints answer "not configured"; no 4.0 mapping, fee or seal appears  
**Acceptance scenarios:** see ### US-90.1 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0579-AC-001`

### US-90.2: Complete, non-overlapping grading intervals with explicit input and rounding semantics
**As a** registrar configuring a grading scale  
**I want to** every band checked at the point immediately below, on and above each endpoint for integer and fractional inputs, with input unit and rounding stage declared  
**So that** no gap, overlap or implicit pre-rounding silently changes a grade

**Priority:** P1  
**Independent test:** Publish a scale with whole-integer bands and feed 69.5: it is refused as a gap unless a rounding rule is declared; a scale with overlapping bands cannot be activated  
**Acceptance scenarios:** see ### US-90.2 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0580-AC-001`

### US-90.3: Map published results to exact grade points with immutable scale provenance
**As a** registrar and student  
**I want to** a grade label and exact decimal points derived only from an authorized published result and its exact scale, unit and rounding version  
**So that** a later scale change, a draft, a stale scale or a client value cannot overwrite the registration or the published source, and corrections keep the original mapping

**Priority:** P1  
**Independent test:** Map a fractional published result under scale v1, publish scale v2: the old mapping and provenance remain; an unknown input unit is rejected; a correction appends an attributable new mapping version  
**Acceptance scenarios:** see ### US-90.3 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0581-AC-001`

### US-90.4: Specify GPA cohort, repeats, transfer, incomplete and credit treatment explicitly
**As a** registrar  
**I want to** the GPA numerator and denominator determined only by a named versioned inclusion and credit rule  
**So that** repeated, transferred, withdrawn and incomplete courses, attempted versus earned credits, amnesty and programme changes are never silently included or excluded

**Priority:** P1  
**Independent test:** Calculate a GPA for a learner with a repeat, a transfer, a withdrawal and an incomplete under two different rules: each result follows its rule exactly; with no rule in force the calculation is refused with "rule missing"  
**Acceptance scenarios:** see ### US-90.4 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0582-AC-001`

### US-90.5: Publish deterministic content-addressed GPA projections from frozen results
**As a** registrar  
**I want to** each GPA projection computed from a frozen set of authorized published results and a rule version, content-addressed, with corrections superseding atomically  
**So that** replay gives the same projection, a stale cache cannot authorize a decision and a concurrent correction yields a linked supersession or an explicit conflict, never mixed-source output

**Priority:** P1  
**Independent test:** Replay the same frozen result set and rule: identical projection digest; correct a published result after snapshot: a recomputed version supersedes the old one with lineage; race a correction against publication: either linked supersession or explicit conflict  
**Acceptance scenarios:** see ### US-90.5 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0583-AC-001`

### US-90.6: Minimize transcript fields under the approved issuer schema
**As a** registrar and data protection officer  
**I want to** the transcript document to contain only the fields the approved issuer schema allows  
**So that** sensitive learner fields in the database never leak into a document because an issuer asked for more

**Priority:** P1  
**Independent test:** Ask an issuer configuration to include extra sensitive fields beyond its schema: the document omits them while the database retains them  
**Acceptance scenarios:** see ### US-90.6 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0584-AC-001`

### US-90.7: Authenticate issuance with verifiable issuer keys, not a scanned seal
**As a** recipient institution verifier and registrar  
**I want to** official verification to depend on the configured issuer, algorithm and key/seal version over the exact document bytes  
**So that** a scanned seal attached to client-generated bytes, or a substituted issuer, algorithm or key version, is refused without altering the retained original evidence

**Priority:** P1  
**Independent test:** Attach a scanned seal to client-generated bytes: verification fails; verify valid issuer evidence for the exact bytes: passes; substitute the key version: refused  
**Acceptance scenarios:** see ### US-90.7 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0585-AC-001`

### US-90.8: Distinguish transcript completeness from official authenticity
**As a** learner, registrar and recipient  
**I want to** interim/final and official/unofficial to be independent labels, with the as-of source set and pending, appealed and omitted results stated  
**So that** no completeness state implies a signature and no seal implies that all results are final

**Priority:** P1  
**Independent test:** Render all four combinations: each is labelled; an unofficial final transcript carries no seal; an official interim transcript states its as-of boundary and pending/appealed results  
**Acceptance scenarios:** see ### US-90.8 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0586-AC-001`

### US-90.9: Authorize transcript purpose and recipient independently of expected use
**As a** learner or authorized requester  
**I want to** to select a purpose and recipient and have disclosure authorized for that exact recipient  
**So that** choosing "transfer" or "scholarship" never grants external access, and the record never claims the recipient accepted or relied on it without authentic outcome evidence

**Priority:** P1  
**Independent test:** Choose scholarship as purpose then swap the recipient: disclosure is re-authorized for the new recipient; delivery is recorded as delivery only, with no acceptance claim  
**Acceptance scenarios:** see ### US-90.9 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0587-AC-001`

### US-90.10: Issue, sign and retrieve exact transcript bytes with separate fees and correction or revocation evidence
**As a** registrar, issuer and learner  
**I want to** an immutable content-addressed artifact signed by an approved issuer key, retrievable through a short-lived capability, with any fee a separate exact-money obligation  
**So that** after key rotation or a source correction, the old bytes remain verifiable with their historical key and supersession status

**Priority:** P1  
**Independent test:** Issue a transcript, rotate the issuer key and correct a source grade: the original bytes still verify against the historical key and show "superseded by" the corrected issuance  
**Acceptance scenarios:** see ### US-90.10 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0588-AC-001`

### US-90.11: Publish recognition only after a versioned award and lawful disclosure decision
**As a** awards committee and student  
**I want to** recognition (for example a high-GPA list) to exist only as a versioned award projection with an approved rule and lawful disclosure authority  
**So that** reaching an example 3.5 GPA publishes nothing automatically, and withdrawn permission stops new disclosure while retaining the original award and correction link

**Priority:** P2  
**Independent test:** Reach a 3.5 GPA with no award decision: nothing is published; under an approved rule exercise ties and exclusions and publish only to the authorized audience; withdraw permission: no new disclosure  
**Acceptance scenarios:** see ### US-90.11 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0589-AC-001`

### US-90.12: Separate academic standing and support from a cached GPA
**As a** academic board and student  
**I want to** probation or discontinuation to be a reasoned, appealable decision by a current authorized actor under the programme rule, with support-plan access as a separate minimum-purpose grant  
**So that** changing a GPA cache can never silently reduce load, discontinue study or apply a sample probation interval

**Priority:** P1  
**Independent test:** Change a GPA cache and demand probation: no standing change occurs; an authorized decision with policy and evidence, notice and appeal is the only path; support-plan access is a distinct grant  
**Acceptance scenarios:** see ### US-90.12 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0590-AC-001`

### US-90.13: Include recognition fields only when award and issuer disclosure policy both permit
**As a** registrar  
**I want to** a held recognition award to stay out of the transcript unless the issuer disclosure policy also authorizes the field  
**So that** the private projection can persist without leaking, and completing a programme never implies public recognition or consent

**Priority:** P2  
**Independent test:** Hold an award without transcript disclosure permission: the transcript lacks the recognition field while the private award projection remains  
**Acceptance scenarios:** see ### US-90.13 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0591-AC-001`

### US-90.14: Verify grading boundaries, transcript signing, completeness and appeal recovery before activation
**As a** verification engineer  
**I want to** independent evidence for boundary marks, rounding stages, zero or missing credits, scale withdrawal, repeat/replacement races, snapshot completeness, signing and key rotation, and appeal identity, conflict and concurrent publication  
**So that** each exact outcome passes independently before transcript activation, with signals and recovery defined for every failure

**Priority:** P1  
**Independent test:** Run the adversarial set: below/on/above each band at each rounding stage, zero credits, withdrawn scale, rotated/revoked/superseded keys, swapped appeal identity and a concurrent appeal/publication race; each returns the defined result or denial with its signal and recovery  
**Acceptance scenarios:** see ### US-90.14 under Acceptance Criteria  
**Acceptance criteria covered:** `BP-BLUEPRINT-0594-AC-001`

---

## Requirements

### Functional Requirements

- **FR-001** (`BP-BLUEPRINT-0579-001`): Transcript issuer, grading scale, GPA/standing rule, transcript contents, issuer/signature, correction, fee, disclosure and appeal MUST each be effective-dated, versioned authority inputs per institution; with none configured, the system MUST NOT infer a 4.0 scale, a 0-100 mark range, letter grades, a fee, or official transcript authority.
- **FR-002** (`BP-BLUEPRINT-0579-001`): The Blueprint grade table, "4.0", "KES 500", "2.0 threshold" and "GPA 3.5" are non-normative examples and MUST NOT appear as defaults in code, seeds or fixtures that run in a non-test profile.
- **FR-003** (`BP-BLUEPRINT-0580-001`): A grading scale version MUST define complete, non-overlapping intervals over its declared input unit with explicit inclusive/exclusive endpoints and a declared rounding stage; a scale that has a gap or overlap for any representable input MUST be refused at activation.
- **FR-004** (`BP-BLUEPRINT-0580-001`): Every endpoint MUST be tested immediately below, on and above for integer and fractional inputs; whole-integer bands MUST NOT be reused for decimal, other-unit or pre-rounded inputs without published interval and rounding semantics, and no pre-rounding change MAY be accepted implicitly.
- **FR-005** (`BP-BLUEPRINT-0581-001`): A label and exact decimal/rational grade point MUST be derived by NestJS only from an authorized published result and the scale/unit/rounding version it references; the mapping and its provenance MUST be preserved with the source result, unknown input units MUST be rejected, and the mapping MUST NOT overwrite a registration row.
- **FR-006** (`BP-BLUEPRINT-0581-001`): A draft, stale scale or client-supplied value MUST NOT overwrite the published source or a stored mapping; a correction MUST retain the original mapping and add an attributable new version.
- **FR-007** (`BP-BLUEPRINT-0582-001`): The effective GPA rule version MUST state included publication states and periods, attempted versus earned credits, transfer/equivalency, failed/withdrawn/incomplete treatment, repeats/grade replacement, academic amnesty, programme changes and rounding; each numerator and denominator MUST follow that exact rule.
- **FR-008** (`BP-BLUEPRINT-0582-001`): A missing rule element MUST NOT silently include or exclude a result: the calculation MUST be refused as incomplete (with the missing element named); no "all semesters", failed-course or retake treatment is assumed.
- **FR-009** (`BP-BLUEPRINT-0583-001`): A GPA projection MUST be computed deterministically from a frozen set of authorized published result versions and a named rule version, content-addressed, compared with the prior projection with lineage retained, and published or superseded atomically; replay of the same inputs MUST yield the same content address.
- **FR-010** (`BP-BLUEPRINT-0583-001`): A mutable `cumulative_gpa` cache MUST NOT be the evidence authority and a stale cached value MUST NOT authorize a decision; a concurrent source correction MUST produce a linked atomic supersession or an explicit conflict, never mixed-source output.
- **FR-011** (`BP-BLUEPRINT-0584-001`): The transcript document MUST contain only fields permitted by the approved issuer schema; sensitive learner fields present in the database MUST be omitted when the schema does not allow them.
- **FR-012** (`BP-BLUEPRINT-0585-001`): Official verification MUST require verifiable issuer identity, signature/seal algorithm and key/version evidence over the exact document bytes; a scanned seal image or client-generated bytes MUST NOT establish authenticity, and a substituted issuer, algorithm or key/seal version MUST be refused without altering the retained original evidence.
- **FR-013** (`BP-BLUEPRINT-0585-001`): Issuer keys MUST be managed under the key-custody controls (approved key, rotation, revocation, supersession) of the release/trust lane; private keys MUST NOT be accessible to application code paths outside the signing operation.
- **FR-014** (`BP-BLUEPRINT-0586-001`): Transcript scope (interim/final) and authenticity (official/unofficial) MUST be independent labels: interim states the exact as-of boundary; final is permitted only when the issuer completeness rule is satisfied; pending, appealed and deliberately omitted results MUST be explicitly labelled; an unofficial projection MUST NOT present an issuer seal.
- **FR-015** (`BP-BLUEPRINT-0586-001`): An official issuance MUST bind issuer, exact bytes, issuance time and the approved physical or cryptographic verification, revocation and supersession mechanism; completeness or a scanned seal MUST NOT supply issuer authority.
- **FR-016** (`BP-BLUEPRINT-0587-001`): The requester MUST select purpose, recipient and transcript type after current identity/relationship validation; disclosure authority for that exact purpose and recipient MUST be checked independently of the expected external use; substituting the recipient MUST re-authorize.
- **FR-017** (`BP-BLUEPRINT-0587-001`): A permitted transfer/scholarship purpose and valid recipient grant MAY authorize delivery only; the record MUST NOT assert that the recipient accepted, recognized or relied on it without separate authentic outcome evidence.
- **FR-018** (`BP-BLUEPRINT-0588-001`): Official issuance MUST follow requested -> source_frozen -> generating -> verified -> issued with correction/reissue linkage and retrieval expiry; NestJS MUST build a content-addressed artifact from one consistent set of published source versions; the configured issuer MUST sign the exact bytes with an approved key; client PDF output is never issuance authority.
- **FR-019** (`BP-BLUEPRINT-0588-001`): Retrieval MUST use a short-lived, object-specific backend capability; e-mail MAY carry a minimum disclosure notice but not an unprotected transcript attachment; physical issue MUST record custody/receipt where required.
- **FR-020** (`BP-BLUEPRINT-0588-001`): Any fee MUST be a separately approved exact-money obligation (exact decimal with currency, not a Boolean `fee_paid`) and MUST NOT silently deny an otherwise protected access right; after key rotation or source correction the old bytes MUST remain verifiable with the historical key and supersession status.
- **FR-021** (`BP-BLUEPRINT-0589-001`): Recognition MUST be a versioned award projection under an approved rule (eligibility, exclusions, ties, correction, opt-out/consent, audience, publication); a GPA example value MUST NOT trigger it, and publication MUST be only to the exact authorized audience.
- **FR-022** (`BP-BLUEPRINT-0589-001`): A correction to a source result or the withdrawal of publication permission MUST retain the original award and a linked correction and MUST refuse new unauthorized disclosure; no sample GPA or transcript Boolean supplies recognition.
- **FR-023** (`BP-BLUEPRINT-0590-001`): Academic standing (probation, reduced load, support action, discontinuation) MUST be a separate, reasoned, appealable, versioned decision by a current authorized actor under the programme rule, with effective policy/evidence, notice and appeal; it MUST NOT be imposed by a cached GPA or hidden automation.
- **FR-024** (`BP-BLUEPRINT-0590-001`): Support-plan and service data MUST remain purpose-partitioned from the minimum standing projection and be accessed only under a separate minimum-purpose grant.
- **FR-025** (`BP-BLUEPRINT-0591-001`): Recognition fields (labels such as honours classes) MUST appear on a transcript only when an approved award decision exists AND the issuer disclosure policy authorizes that field; otherwise the award stays a separate private projection and completion never implies consent.
- **FR-026** (`BP-BLUEPRINT-0594-001`): Before transcript activation, independent evidence MUST cover: decimal and integer boundary marks at every rounding stage; zero or missing credits; missing/withdrawn scale; repeat/replacement and correction races with snapshot generation and publication; snapshot completeness; content signing, key rotation, verification, revocation and supersession; and appeal identity, conflict, deadline exception and concurrent publication.
- **FR-027** (`BP-BLUEPRINT-0594-001`): Each case MUST define the expected authoritative result or denial, the observable signal, containment and the operator/user recovery; an incomplete calculation MUST be refused while retaining the last valid projection for authorized correction, and source mismatch MUST be signalled and reconciled to the original generation identity without mixed cohorts or overwritten history.
- **FR-028** (`BP-BLUEPRINT-0594-001`): Invalid or substituted issuer authority MUST NOT validate a current issue; legitimate historical verification keeps its actual key/version and linked correction; a verification or revocation mismatch MUST stop affected issuance pending authorized key/artifact recovery; an appeal MUST admit only the current permitted identity, exception and reviewer and retain a reasoned notice and immutable outcome.
- **FR-029** (`BP-BLUEPRINT-0586-001`, `BP-BLUEPRINT-0588-001`): While no published operation serves a portal workflow's transcript read, the portal MUST report that transcript as not available, MUST send no request, and MUST NOT show a zero GPA, zero credits, an empty course list or a browser-built transcript document, official or unofficial. *Verified by:* `apps/portal/src/tests/bindings-1/` for the read and export functions; the screen wording is not yet met.
- **FR-030** (`BP-BLUEPRINT-0587-001`; PROVISIONAL, J065): A transcript request MUST move only along pending to processing or rejected, processing to ready or rejected, and ready to delivered; `issued` belongs to signed issuance, and a delivered, rejected or cancelled request MUST NOT be reopened. The mover MUST hold `transcript.prepare` at the request's own school with a proven second factor, read again after the row lock in the writing transaction, and MUST NOT be the requester or the learner. A move MUST name the status reviewed (409 if changed) and store its intent with person, school, request and step. `transcript.request.read` lists the school's requests; a requester sees only those they filed. Lists are keyset pages of at most 100. No route creates a request (OQ-SCREENS-90-1). *Verified by:* `backend/src/grades/request-queue/queue.http.spec.ts`, `apps/portal/src/tests/pages/transcripts.test.tsx`.

### Global acceptance applicability (BP-GLOBAL-AC-013, generated from the register)

Every owned row carries the per-row cells of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` columns `BP_GLOBAL_AC_001..013`. Under BP-GLOBAL-AC-013 and PRODUCT_SPEC section 6 an `APPLIES` cell is discharged by this spec's FRs, Gherkin scenarios and Definition of Done (security/isolation in Data Ownership & Isolation and Security, Privacy & Offline; accessibility in UX Content; offline in Security, Privacy & Offline; operations in Observability & Operations; release in Release Status), and a `PENDING` cell is an open owner/reviewer disposition that blocks approval and activation of the row; it is never read as satisfied.

| Rows | Record kind / profile | `APPLIES` | `PENDING` |
|------|-----------------------|-----------|-----------|
| `BP-BLUEPRINT-0579-001`, `BP-BLUEPRINT-0580-001`, `BP-BLUEPRINT-0581-001`, `BP-BLUEPRINT-0582-001`, `BP-BLUEPRINT-0584-001`, `BP-BLUEPRINT-0586-001`, `BP-BLUEPRINT-0588-001`, `BP-BLUEPRINT-0590-001`, `BP-BLUEPRINT-0591-001`, `BP-BLUEPRINT-0594-001` | CONTROL_PREREQUISITE / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |
| `BP-BLUEPRINT-0583-001`, `BP-BLUEPRINT-0585-001`, `BP-BLUEPRINT-0587-001`, `BP-BLUEPRINT-0589-001` | ATOMIC_REQUIREMENT / FULL_SCOPE_PROPOSAL_UNAPPROVED | 013 | 001..012 |

---

## Assumptions

- Transcripts, GPA and academic standing are outside FIRST_SCHOOL_PORTAL_V1: the profile lists "Transcripts, GPA, competency records" as not collected, report cards and exports are disabled, and grade publication goes to staff only. All 14 rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`; this spec is the target contract for a later university/college profile.
- The grading scale, GPA rule, issuer schema, completeness rule, fee, disclosure policy, recognition rule and standing rule are all institution data (versioned, effective-dated); the first such institution is not yet named. LB-07-ACADEMIC already forbids inventing a scale, weight, rounding rule or pass mark.
- Published result versions come from the grade publication transitions (`BP-GRADE-PUBLISH-001`, corrections append reasoned versions); this feature never changes a result.
- Issuer signing keys are custodied by the release/trust lane (ADR-007, LB-10); this feature defines what is signed and how verification works, not the key ceremony.
- Document issuance (artifacts, short-lived capabilities, quarantine where needed) reuses the file/issuance lifecycle; with OWNER-FILE-001 in force for release 1 no private file operation is enabled.
- Money (fees) uses exact decimals with currency per `INV-MONEY-002`; no payment provider is assumed (OWNER-PROVIDER-001).

## Edge Cases

- Fractional mark 69.5 under a whole-integer scale with no rounding rule: refused as a gap; with a declared round-half-up stage it maps to the next band exactly once, recorded with the rounding stage.
- Mark exactly on an endpoint (for example the boundary between two bands): the inclusive/exclusive rule decides, tested below/on/above.
- Course with zero credits or missing credits: excluded from the denominator only if the rule says so; otherwise the calculation is refused as incomplete.
- Repeated course with grade replacement vs average: the rule decides; an undeclared repeat treatment refuses the calculation.
- Transfer credit with no grade points: counted toward earned credits only if the transfer/equivalency rule says so; never invented as 0.0.
- Incomplete or withdrawn course: excluded or included only per rule; never counted as a failing 0.0 by default.
- Scale withdrawn after results were mapped: past mappings keep their provenance; new mappings need an active scale; a missing scale refuses mapping.
- Source result corrected after snapshot capture: a recomputed projection supersedes the old one with lineage; an in-flight issuance for the old snapshot either completes as the superseded issuance or is blocked as source-mismatch.
- Issuer key rotated or revoked between issue and verification: the document verifies against the historical key and shows "key rotated/revoked" and any supersession; a revoked key for an in-flight issuance stops it.
- Appeal against a result races with transcript publication: either a linked supersession or an explicit conflict; the transcript never mixes pre- and post-appeal results.
- Requester changes the recipient after approval: re-authorization is required; the old delivery record stays.
- Fee unpaid and an otherwise protected access right (for example a learner's own record): the fee cannot silently deny that right; policy states the alternative.
- Recognition permission withdrawn after publication: no new disclosure; the original award and a linked correction are retained.
- Programme change mid-study: GPA treatment follows the rule's programme-change element; undeclared treatment refuses the calculation.

## Success Criteria

- **SC-001**: For each of the 14 acceptance criteria D2-D5 anchors pass; every PRODUCT_SPEC acceptance case is a named scenario and a map row.
- **SC-002**: Boundary suite: for every band of every fixture scale and every rounding stage, below/on/above endpoints for integer and fractional inputs map deterministically; any gap or overlap is rejected at activation.
- **SC-003**: Determinism: the same frozen result set and rule version produce byte-identical projection digests across 3 fresh processes; a correction produces a new digest and a lineage link.
- **SC-004**: No `cumulative_gpa` or other cache read authorizes a standing, recognition or issuance decision (static check and negative tests).
- **SC-005**: Verification matrix: official bytes verify with the signing key, fail with a scanned seal, a wrong issuer, algorithm or key version; rotated/revoked keys verify historically with the correct status.

---

## Data Ownership & Isolation

Every scale, rule, snapshot, projection, request, issuance, award and standing decision belongs to one tenant and one leaf school scope (ADR-006; faculty and department are attributes inside that leaf, not additional authorization scopes, because ADR-006 section 9 forbids implied nesting). NestJS predicates tenant plus school plus resource on every query (Prisma bypasses RLS) and decides access by relationship and capability (the learner themself, an authorized requester, the registrar, the issuer), not by role label (CLAUDE.md rules 8, 10).

| Rule | Requirement |
|------|-------------|
| **Learner** | reads their own projections and transcripts and requests issuance; no other learner's data; cannot alter any result, rule or decision. |
| **Authorized requester** | a guardian or sponsor only through a validated relationship and a purpose-specific grant; the grant is for delivery to the named recipient only. |
| **Registrar / issuer** | builds and signs artifacts within their school; the signing operation is separate from the preparer; issuer identity and key version are bound to the issuance. |
| **Academic board / awards committee** | decides standing and recognition with current authority and separation from result entry; cannot sign transcripts unless also the issuer. |
| **Recipient (external)** | receives only through a short-lived object-specific capability for the exact purpose; no standing access. |
| **Cross-school / cross-tenant** | a student, scale, rule or artifact from another school answers the generic not-found. |
| **Platform operator** | no school-content capability; cannot read transcripts or sign. |
| **Denial logging** | denials are logged without grades, names or document identifiers beyond ids. |

## Key Entities

- **GradingScaleVersion**: effective-dated scale: input unit, intervals with endpoint rules, rounding stage, labels, exact grade points; immutable once active.
- **GpaRuleVersion**: inclusion and credit rule: publication states, periods, attempted/earned, transfer, failed/withdrawn/incomplete, repeats, amnesty, programme change, rounding.
- **ResultMapping**: immutable mapping of a published result version to label and points with the scale version and rounding provenance.
- **FrozenResultSet / GpaProjection**: content-addressed projection with the result versions, rule version, digest, lineage and supersession link.
- **IssuerSchema**: approved fields and completeness rule per issuer; minimization authority.
- **TranscriptRequest**: requester, purpose, recipient, type (interim/final x official/unofficial), fee obligation reference, state.
- **TranscriptArtifact / Issuance**: content-addressed bytes, source snapshot, issuer, algorithm, key id/version, issued_at, signature, verification/revocation/supersession records, retrieval expiry.
- **DisclosureGrant**: purpose + recipient authorization with expiry; delivery record separate from acceptance evidence.
- **AwardDecision / RecognitionProjection**: versioned award under a rule with audience and consent state; private by default.
- **StandingDecision / SupportGrant**: reasoned, appealable standing decision with policy, evidence, notice; separate minimum-purpose support access grant.
- **AppealCase**: identity, reviewer, deadline exception, outcome (immutable), links to affected projections.

---

## API Requirements

Existing routes are shown with their target change; new names are proposed until LB-09 assigns `catalogue_operation_id`s. DTOs are class-validator DTOs with Swagger decorators; lists are paged at most 100; mutating calls carry `intent_id`, `base_version` and the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`; Postgres `idempotency_keys`, 24 h dedup horizon; the per-table `unique(tenant_id, intent_id)` is the backstop after it, and the same intent with a different semantic digest returns `409`); money fields are exact decimal strings with currency; generated TypeScript/Dart clients are regenerated, never hand-edited.

| Method | Endpoint | Auth / predicate | DTO and response | Errors, idempotency, limits |
|--------|----------|------------------|------------------|-----------------------------|
| `PUT`/`POST` | `/grades/scales` and `/scales/:id/versions` (proposed; evolve existing `GET /grading/scale`, `GET /grading/scale/effective`, `POST /grade-scale-settings`, `POST /grades/scale-settings`) | Registrar/academic office within school; separation from result entry | Creates a draft scale version; `activate` validates completeness (no gap/overlap) and rounding | 422 `GRADING.SCALE_GAP`/`SCALE_OVERLAP`; versions immutable once active; idempotent |
| `POST` | `/grades/results/:resultId/mapping` (proposed) | System operation on published results; registrar for corrections | Maps a published result version to label + points with provenance | 422 unknown input unit; draft/stale scale refused; corrections append |
| `POST` | `/grades/students/:studentId/gpa/projections` (proposed; replaces `POST .../gpa/calculate` for official use) | Registrar; learner reads | Freezes the result set, applies the rule, returns the content-addressed projection and lineage | 422 `GPA.RULE_INCOMPLETE` naming the missing element; 409 conflict on concurrent correction; replay returns same digest |
| `GET` | `/grades/students/:studentId/gpa` and `/gpa/current` (existing) | Learner (own) or authorized staff | Returns the latest projection (digest, rule version, as-of); never a bare cache value | Cache values not authoritative; staleness flagged |
| `POST` | `/transcripts/requests` (proposed; evolves transcript requests) | Learner or authorized requester after relationship validation | Body: purpose, recipient, type, `intent_id`; returns request with fee obligation reference if any | 403 disclosure not authorized; fee never blocks a protected right; idempotent |
| `POST` | `/transcripts/requests/:id/issue` (proposed) | Configured issuer (separate from preparer) | Freezes sources, generates, verifies, signs exact bytes; returns issuance with key/version | 409 source mismatch; 409 key revoked/unknown; no client PDF accepted |
| `GET` | `/transcripts/issuances/:id/download` (proposed) | Requester/recipient via short-lived capability | Streams exact bytes through a one-purpose capability | Expiring capability; audit; e-mail carries notice only |
| `POST` | `/transcripts/verify` (proposed) | Public/recipient with the document or id | Verifies issuer, algorithm, key version, revocation and supersession against the exact bytes | Generic results; scanned seal refused; no school data returned beyond verification result. Input is either the exact document bytes (at most 10 MiB, digest computed server-side) or an issuance id plus a verification code of at least 128 bits of entropy printed on the document; an id alone verifies nothing, so issuance ids cannot be enumerated, and an unknown id, wrong code and revoked document return the same response shape and timing class. Rate limit 10 per 60 s and 100 per 24 h per client IP, `429` with `Retry-After` |
| `GET` | `/grades/transcript/:studentId` (existing on-the-fly projection) | Existing authorization; target: unofficial interim projection only | Labelled unofficial/interim with as-of and omissions; never presented as official | Superseded by issuance for any official use |
| `POST` | `/awards/decisions` and `/standing/decisions` (proposed) | Awards committee / academic board with current authority | Body: rule version, evidence, reason, notice, `base_version` | Idempotent; appeal supported; cached GPA never decides |
| `POST` | `/standing/appeals` (proposed) | Student or authorized representative | Opens an appeal with identity and deadline exception checks | Immutable outcome; concurrent publication conflict handled |

**Current-state delta (verified in the live repo):** `letterToPoints` falls back to a hard-coded US 4.0 letter map when no tenant scale is configured; `standingFromGpa` derives `president_list`/`dean_list`/`good`/`probation`/`suspension` from a GPA ratio against fixed fractions (defaulting the scale maximum to 4.0) and is fed by the mutable `student_program_enrollments.cumulative_gpa` cache; `grading_systems.grade_ranges` is an unversioned JSON column with a unique `(tenant_id, system_type)`; `GET /grades/transcript/:studentId` builds a transcript on the fly from weighted aggregates (verified or released grades only) with no issuer, signature, content address or purpose/recipient; `transcript_requests` stores `request_type` default "official", free-text `purpose`/`destination` and a Boolean `fee_paid`; `university-registrar` only counts/lists requests.
**Error codes (extend the `ErrorCode` enum in `backend/src/common/errors/error-codes.ts`, `DOMAIN.CATEGORY.SPECIFIC` values; the short names used in the table above map one-to-one):** `GRADING.SCALE.GAP`, `GRADING.SCALE.OVERLAP`, `GRADING.UNIT.UNKNOWN`, `GPA.RULE.INCOMPLETE`, `GPA.SOURCE.MISMATCH`, `TRANSCRIPT.DISCLOSURE.NOT_AUTHORIZED`, `TRANSCRIPT.SIGNATURE.INVALID`, `TRANSCRIPT.KEY.REVOKED`, `STANDING.APPEAL.CONFLICT`, plus `WORKFLOW.*`.

**Rate limits:** every route inherits the `AppThrottlerGuard` per-user defaults in `backend/src/app.module.ts` (5 per 1 s, 30 per 10 s, 120 per 60 s; provisional until LB-34); additionally transcript requests 10 per 24 h per learner, issuance 30 per 60 s per issuer, projection recompute 20 per 60 s per registrar, public verify as stated in its row. Paths in this table are relative to the global `/api/v1` prefix set in `backend/src/app-setup.ts` (cross-spec convention in `features/README.md`).

### Cross-spec API conventions (features/README.md, items 1 to 7)

Route paths in this file are relative to the global `/api/v1` prefix (`backend/src/app-setup.ts`). Effectful mutations carry the `Idempotency-Key` header (SECURITY_SPEC 1.5; the existing `IdempotencyInterceptor` also accepts the legacy `X-Idempotency-Key`) plus a body `intent_id`, both bound to `catalogue_operation_id`, actor/scope and semantic digest. An error code here that is not already in `DOMAIN.CATEGORY.SPECIFIC` form is a working label that feature 53 registers in that form in `backend/src/common/errors/error-codes.ts`; statuses come from `ERROR_STATUS_MAP` (no `206`, no `423`). An operation the active profile does not admit answers the single registered disabled-operation response before any domain read (today `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAdmissionGuard`; target `404 RELEASE.OPERATION.DISABLED`, and `503 RELEASE.AUTHORITY.UNAVAILABLE` only while the release authority is unavailable, decided O-53-4), and clients discriminate by `code`, never by HTTP status. Target lists are keyset-paginated, default 25 and at most 100 per page; an existing offset-paged route inventoried in this file is current state to migrate, not the target. Any rate limit named here is a provisional planning value applied as a per-route `@Throttle` override on the shared `PostgresThrottlerStorage` tiers (short 5 per 1 s, medium 30 per 10 s, long 120 per 60 s; SECURITY_SPEC 1.2), with counters shared across instances, fail-closed on counter-store failure, `429` with `Retry-After` and no existence leak, calibrated by LB-34.

## Screen Requirements

**Portal (MUI v7), registrar and academic office (`GradesManager`, `ReportCardGenerator`, university `registrar/Dashboard`, `dean/Dashboard`, `dvc/DVCPendingApprovals`):** (1) Grading scale editor with an interval table, endpoint inclusivity, rounding stage and a live **Gap/overlap checker** that shows a number-line with unmapped ranges and the first failing input; (2) GPA rule editor (checklist of treatments with required choices) and **Projection** viewer with digest, rule version, lineage and a "recompute" action; (3) Transcript request queue with purpose, recipient, type chips (Interim/Final x Official/Unofficial), fee obligation and **Issue** (issuer role) with source-frozen preview and verification status; (4) Standing and recognition decision pages with reasons, evidence, notice and appeal state.
**Learner / student surfaces (portal and native):** my GPA and transcript requests with clear labels; "This is an unofficial interim record" banner where applicable; download through the capability only; **Flutter grades screens** display points only from the mapped result and never recompute locally; recognition and standing appear only when decided and disclosed.
**States:** loading skeleton; empty ("No scale configured yet" / "No transcript requests"); error with retry; denied; conflict (stale version: reload); not configured; incomplete ("GPA cannot be calculated: repeat treatment is not defined"); source-mismatch with reconcile guidance; offline: online-only for configuration, issuance and decisions; native may show a cached, stale-labelled read-only GPA/transcript summary only under a later approved native profile that names it (see Security, Privacy & Offline).
**Accessibility:** WCAG 2.2 AA; number-line checker has a table equivalent; chips carry text; PDFs are tagged where the issuer schema allows and a screen-reader friendly HTML view is offered; dialogs trap and restore focus.

### Portal behaviour while mean score and learner transcript-request scope is undecided

Whether the mean-score and learner transcript-request product is enabled, served through the registrar journeys or retired is an owner decision. This section does not decide it and enables nothing. Until the owner decides:

- **PG-90-1** Every HTTP call made by a wrapper under `apps/portal/src/lib/api/grades` MUST name a method and path published in `backend/openapi.json`. A literal path segment MUST NOT be accepted as a value of a published path parameter. A wrapper whose operation is not published MUST refuse with the stable client code `GRADES.OPERATION_NOT_PUBLISHED` without sending a request, and MUST NOT answer with an empty or invented result.
- **PG-90-2** A portal screen that depends on such a wrapper MUST show an explicit "not available" state. It MUST NOT show an empty result, a zero count, sample figures, a "coming soon" promise or a disabled form, and it MUST NOT send the request. The state carries text (not colour alone) under the screen's heading.
- **PG-90-3** A published operation is bound in place of an unpublished call only when it serves the same request with the same authority and response contract. The registrar transcript read is registrar authority over registrar records and is not a learner's own request list.

---

## Data Model Requirements

**Scope columns and delivery path (cross-spec conventions 8, 9 and 18).** Every tenant-scoped table this file proposes or changes (parent, child, fact, event, grant and projection tables alike) carries `tenant_id` and, when school-scoped, the ADR-006 leaf `organization_id`, with composite same-scope foreign keys, even where a row below lists only its distinguishing columns; a `NULL` `organization_id` is never a wildcard, and a table without `tenant_id` must name a proposed closed catalogue class with server-derived scope and independent review. A row below that omits these columns is a defect, not an exemption. Migrations go only through `supabase/migrations/` with RLS enabled; because no D2-D5 task in `PRODUCT_DEVELOPMENT_TASKS.json` declares `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` or `packages/**`, delivering any table, column or regenerated client here needs the catalogue-level GRAPH-TASKS rebind first (graph scope rejects undeclared paths; `new_paths` does not widen it).

`grading_scale_versions` (new, tenant + school scoped, immutable once active): `id`, `tenant_id`, `organization_id`, `scale_key`, `version_no`, `input_unit`, `intervals jsonb` (endpoint inclusivity), `rounding_stage`, `labels`, `points numeric(10,4)`, `effective_from`, `activated_by`, `intent_id`; activation check function rejects gaps/overlaps; replaces mutable `grading_systems.grade_ranges` for official use.
`gpa_rule_versions` (new): `id`, `tenant_id`, `organization_id`, `version_no`, all treatment elements, effective dates, `intent_id`; append-only.
`result_mappings` (immutable): `id`, `tenant_id`, `organization_id`, `result_version_id`, `scale_version_id`, `input_value numeric`, `label`, `points numeric(10,4)`, `rounding_applied`, `supersedes`; unique `(result_version_id, scale_version_id)`.
`gpa_projections` (immutable): `id`, `tenant_id`, `organization_id`, `student_id`, `rule_version_id`, `frozen_result_ids uuid[]`, `digest char(64)` (unique per tenant), `values jsonb`, `supersedes`, `lineage`; `student_program_enrollments.cumulative_gpa` becomes a non-authoritative display cache rebuilt from the latest projection.
`issuer_schemas`, `transcript_requests` (extend: `purpose_code`, `recipient_id`, `type`, `fee_obligation_id`, `state`), `transcript_issuances` (artifact `digest`, `bytes_ref`, `issuer_id`, `algorithm`, `key_id`, `key_version`, `issued_at`, `signature`, `supersedes`, `revoked_at`), `transcript_disclosure_grants`, `award_decisions`, `recognition_projections`, `standing_decisions`, `support_grants`, `appeal_cases` — all tenant-scoped, RLS enabled, immutable fact tables with `intent_id` unique per tenant.
Migrations `YYYYMMDDHHMMSS_*.sql` expand-only first, reversible; backfill creates scale version 1 from `grading_systems` only where an institution has configured it (never from the 4.0 default) and marks legacy `cumulative_gpa` values as unverified cache; no money in Boolean columns going forward (`fee_paid` retained as legacy read-only).

---

## Security, Privacy & Offline

**Threats:** forged or altered transcripts (scanned seals, client PDFs), key compromise or substitution, GPA tampering via cache or concurrent correction, unauthorized disclosure to a claimed recipient, recipient substitution, mixed-source snapshots, fee used to deny rights, public posting of recognition, automated discontinuation, replay of issuance, appeal identity swap. **Controls:** server-built content-addressed artifacts signed by an approved key, key versioning/revocation records, deterministic frozen projections, purpose+recipient grants, one-purpose short-lived capabilities, separation of duties, immutable decisions with appeals, `intent_id` idempotency.
**PII classes:** academic records, identity and admission numbers (child or young-adult data), disclosure recipients, standing and support data (sensitive; purpose-partitioned), fee data; logs and audit events carry ids and states (`transcript.issued`, `transcript.verified`, `transcript.revoked`, `gpa.projection_published`, `standing.decided`, `award.decided`, `disclosure.authorized`).
**Offline:** configuration, projection, issuance, disclosure, standing and award operations are online-only (current authority and signing). A later native profile may cache a read-only, stale-labelled GPA/transcript summary within a custody boundary only if that approved profile names this exact data class and the native session-custody ADR is accepted (CLAUDE.md rule 3: the native release profile stays disabled until then) and purge on lost scope; downloaded or printed official bytes cannot be clawed back and the UI states the irreversible boundary (BLUEPRINT 17.8). FIRST_SCHOOL_PORTAL_V1 collects no transcript or GPA data and has no offline portion.
**Key handling:** private signing keys never leave the signing operation; verification keys and revocation/supersession records are published to verifiers; rotation does not invalidate historical verification.

---

## Non-Functional Requirements

Budgets and thresholds below are targets to be measured and versioned as profile evidence (CLAUDE.md rule 7); none is an invented guarantee. Reference device: a current, obtainable low-end Android phone (2-3 GB RAM) over a constrained 3G-class network for every phone-reachable journey; desktop budgets are measured on the portal in current Chrome/Edge.

- **Latency/budgets:** GPA projection for one learner is bounded by their result count (hundreds); issuance generation and signing is an asynchronous lease-fenced job with a status page; targets measured on desktop; learner read views and downloads measured on a 2-3 GB RAM Android phone over 3G (document size budget set by the issuer schema; a text-first HTML view offered).
- **Scale:** per institution thousands of learners x tens of periods; cohort recomputation after a rule or scale change is a bounded, lease-fenced batch with progress and idempotency; paging <= 100.
- **Availability / RPO-RTO:** issued artifacts and signatures are durable; signing outage degrades to "queued" (never an unsigned official artifact); targets per OWNER-OPS-001 as targets only. Platform RPO/RTO are evidence-gated (OWNER-OPS-001-TARGETS): no RPO or RTO figure is stated until 7 green backup nights and one real-artifact restore on the production project exist; afterwards RTO 4 h / RPO 24 h are targets claimable only while the backup heartbeat is green (no more than 26 h since the last success), the latest real-artifact restore receipt is no more than 35 days old and the school keeps paper registers and receipt books, and the RTO is replaced by the measured staging-drill value plus 50 percent.
- **Localisation:** scales, labels, period names, date formats and languages are institution data; right-to-left and non-Latin names supported in documents; currency from exact decimals with ISO code.
- **Accessibility:** WCAG 2.2 AA for screens; accessible alternative of documents; **Retention:** issued artifacts, signatures, key/revocation records and decisions retained per accreditor/LB-08 matrix; drafts and unissued requests purged by configured window.

---

## Observability & Operations

- **Logs/metrics:** `gpa_projection_total{outcome}`, `gpa_rule_incomplete_total`, `scale_activation_rejected_total{gap|overlap}`, `transcript_issue_total{outcome}`, `transcript_verify_total{result}`, `issuer_key_rotation_total`, `source_mismatch_total`, `appeal_conflict_total`; no grades, names or document content in logs.
- **Alerts:** verification failures above 5 percent of `transcript_verify_total` over 1 hour or 3x the trailing 7-day hourly median (ticket), key revoked with in-flight issuance, projection drift versus rebuild, unsigned official artifact (must be zero), issuance queue age, recognition publication without award decision (must be zero).
- **Audit:** all decisions and issuance steps in the same transaction as the fact; **Runbooks:** key compromise/rotation, wrong transcript issued (supersede/revoke), source correction after snapshot, appeal/publication race, rule correction recompute.
- **Support tooling:** registrar console for requests, issuance states and verification checks; operator sees control-plane counts only.

---

## Failure Modes & Recovery

| Failure | Detection | User-visible behaviour | Idempotency / reconciliation and recovery |
|---------|-----------|------------------------|--------------------------------------------|
| Network loss during issuance request | Client timeout | Shows "request status unknown"; page reload shows state | Same `intent_id` returns the one request/issuance |
| Signing service or key unavailable | Signing step error | Request shows "queued - awaiting issuer signature" | Never produce an unsigned official artifact; retry via lease; alert |
| Source result corrected after snapshot | Source version mismatch at verify step | Issuance blocked or labelled superseded | Recompute projection; reissue with correction linkage; original bytes remain verifiable |
| Issuer key rotated or revoked | Key status check at verify/sign | Verification shows historical-key status; in-flight issuance stops | Authorized key/artifact recovery; reissue with a valid key; supersession record |
| Concurrent appeal and publication | Version/CAS conflict | Explicit conflict message to staff | Linked supersession or conflict; dependent standing/transcript projections reconciled; no invented approval |
| Scale/rule withdrawn or missing | Active-version lookup fails | "Not configured" / "Rule incomplete" messages | Last valid projection retained for authorized correction; no calculation guessed |
| Revoked authority mid-flow (registrar demoted, requester relationship ended) | Authority re-check at each step | Denied generic | No write; audit denial |
| Recipient bounce / link expiry | Delivery or capability expiry | Requester sees "link expired" with re-request | New short-lived capability; delivery record only, no acceptance claim |
| Fee dispute or payment indeterminate | Obligation state | Request shows fee state; protected rights unaffected | Reconcile with the finance lane; fee never silently denies a right |

---

## Rollout, Migration & Feature Flags

- **Release-profile gating:** not enabled in FIRST_SCHOOL_PORTAL_V1 (transcripts, GPA and exports out; report cards disabled). All 14 rows, the transcript navigation and the existing `GET /grades/transcript/:studentId` official wording are absent/denied or relabelled unofficial in that profile.
- **Migration order:** (1) add scale/rule/mapping/projection/issuer/issuance/decision tables; (2) backfill scale version 1 only where the tenant configured it; (3) dual-compute projections and compare with `cumulative_gpa`; (4) relabel the existing transcript endpoint unofficial/interim and gate official issuance behind the new flow; (5) retire `standingFromGpa` and the 4.0 fallback; (6) contract legacy cache authority. Reversible until step 5.
- **Data import:** no historical transcripts are imported as official; legacy documents are out of scope; migrated GPAs are flagged unverified.
- **Flag / kill-switch:** profile removal, tenant restriction, and per-issuer revocation; no client flag.
- **Rollback:** additive schema; issued artifacts are never deleted - corrections supersede or revoke with records.

---

## Dependencies, Risks & Open Questions

**PROVISIONAL (J078 transcript data, 2026-12-29; the owner confirms).** `GET /reports/transcript-data/{studentId}` has no portal use and is not built: no screen offered a transcript built in the browser, and the unused caller is removed. A later transcript download is a server-produced document behind a stored grant.

- **Upstream:** published result versions (BPA-ACADEMIC-PUBLICATION), registration and credits (BPB-TERTIARY-REGISTRATION), issuer keys and trust decisions (ADR-007, LB-10), document issuance lifecycle (BPB-API-FILE-ISSUANCE). **Downstream:** recognition, standing, scholarship/transfer recipients, alumni outcomes (BPB-ALUMNI-OUTCOMES-INTERNATIONAL).
- **Risk: wrong grades/GPA published** - mitigated by determinism, frozen sets, lineage and supersession. **Risk: forged transcripts** - mitigated by signature verification and key custody. **Risk: jurisdictional rules on disclosure/fees** - mitigated by LB-08 matrix and policy data. **Risk: institution cannot supply complete rules** - mitigated by refusing calculations rather than guessing.
- **OPEN question 1:** issuer model (physical seal vs cryptographic signature), key custody and verification service - owner: accountable owner + counsel; decision ids ADR-007 / LB-10 (trust decisions DECIDED in the record, receipts pending; transcript issuer specifics not decided - proposed OWNER-TRANSCRIPT-001).
- **OPEN question 2:** grading scale, GPA rule, completeness, fee and recognition/standing policies of the first tertiary institution - owner: institution; decision id LB-07-ACADEMIC pattern (method decided; no tertiary institution named).

- **Write boundary (DECIDED 2026-10-09: STRUCT-CATALOGUE-REBIND for the shared paths; the module and test paths named here are not yet enumerated in STRUCT-MODULE-PATH-WIDEN and need the same per-feature GRAPH-TASKS edit before the owning task starts; executed as governed GRAPH-TASKS edits, not yet landed):** the declared D3-D5 write ceilings of this feature cover only `backend/src/export`, `backend/src/grades`, `backend/src/university`, 18 `apps/portal/src` files and `apps/flutter/lib` grade files, plus the D2/D5 spec files named in `new_paths`. No task in `PRODUCT_DEVELOPMENT_TASKS.json` or `PRODUCT_TASK_BOUNDARIES.json` lists `supabase/migrations/**` or `backend/prisma/schema.prisma`, and generated contract files are tracked separately (`GENERATED_CONTRACT_PATHS.json`). The tables, columns and routes proposed in this spec (versioned scales, GPA rule and projection tables, issuance and signing records) therefore cannot be delivered inside the current boundary. Before D3 starts the engineering lead must either widen the ceiling or add a migration task for this feature, or reduce the data model to what the ceiling permits. Owner: engineering lead (graph lane); no owner-decision id exists (this is a boundary revision, not a queue item).

### Decisions applied 2026-10-09

On 2026-10-09 the owner delegated every open decision raised by these specs ("for all decisions, i let you make them all using the advisor."). The decisions below are recorded in `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, section "Decisions 2026-10-09 (owner delegation via advisor)", on branch `feature/owner-decisions-2026-10-07`, with the full text, rationale and authorities of each. Every item this file labels open, every "recommended default" and every open question in this file that one of these decisions answers is closed by it: the decision id and value below govern over any older wording in this file. DECIDED-PENDING-EVIDENCE values bind as the provisional target until the named evidence exists. OWNER-ONLY items stay open and are the owner's act. None of this enables an operation: enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2).

- **STRUCT-CATALOGUE-REBIND** (DECIDED). Should the graph task catalogue (PRODUCT_DEVELOPMENT_TASKS.json) let feature tasks write the shared schema, migration, OpenAPI and client-projection files they need (README structural item; convention 18)? **Decided value:** One governed catalogue-level data rebind through a GRAPH-TASKS scope (executed by the catalogue-rebind lane, not by this file) adds `supabase/migrations/**`, `backend/prisma/schema.prisma`, `backend/openapi.json` and `packages/**` to every D3/D4 task whose spec proposes a table, column, index, route DTO or regenerated client, plus `docs/database-schema.md`, `docs/architecture/RBAC.md` and `docs/architecture/ROUTE_CLASSIFICATION.md` to the D3/D4 tasks that change a table, capability or route, and `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to the D1 task of every feature that needs a NEW-CLAUSE. Binding rules: `new_paths` in an anchors file never widens graph scope; no criterion is satisfied by placing its logic or test in an unrelated in-scope file; a D3 that needs a migration is not IMPLEMENTED or VERIFIED until the rebind receipt exists; generated files change only through the pinned generators (`packages/**` generated outputs, `backend/openapi.json` via swagger:export) and migrations follow rule 5 (RLS, `tenant_id`, leaf `organization_id` where school-scoped, or a declared closed class); concurrent writers serialize through the graph scope-conflict rule. Per-change GE receipts stay owner acts.
- **STRUCT-GLOBAL-AC-PENDING** (OWNER-ONLY). PENDING cells in the register's BP_GLOBAL_AC_001..012 columns on every feature's requirements (the 'global acceptance applicability' OPEN in each spec). **Decided value:** Disposition rule decided and binding: no atomic requirement is activated and no control prerequisite is cited as satisfied until each `BP-GLOBAL-AC-001..012` cell is APPLIES with evidence or `N/A:<decision-receipt-ref>`; N/A is never inferred from a feature being disabled. The cell values come only from the second blind independent review (LB-06-K14) reconciled with the first, then the owner's receipts (LB-06-K11 groups, R1). Rows outside the profile keep PENDING and stay disabled. Stays open, owner-only.
- **O-53-4** (DECIDED). The one registered response for a profile-disabled or unadmitted operation (also README design change 5 and former O-41-1). **Decided value:** An operation not in the release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable=true), replacing the unregistered `RELEASE_AUTHORITY_UNAVAILABLE`. Clients discriminate by code only. Entity-level not-found codes inside an admitted operation are unchanged. The blanket 503 stays the containment from Stage A until per-operation admission ships (LB-35). Every denial is audited without payload.
- **DC-5** (DECIDED). Consistency-pass change 5: RELEASE.OPERATION.DISABLED as a working code name. **Decided value:** `RELEASE.OPERATION.DISABLED` is the final registered name (status 404 per O-53-4); `RELEASE.AUTHORITY.UNAVAILABLE` (503) is the second registered code.
- **STRUCT-PROPOSED-IDS** (DECIDED). Proposed decision ids not in the owner queue: OWNER-TVET-001, OWNER-TRANSCRIPT-001 (README), plus OWNER-SAAS-LIFECYCLE-001 (feature 93), OWNER-TRANSPORT-FAMILY-001 (feature 38), OWNER-SECURITY-FAMILY-001 (feature 33) and OWNER-NATIVE-SECURITY-001 (features 26, 34, 42). **Decided value:** Add all six to OWNER_DECISION_QUEUE.md as DEFERRED, each with its trigger: OWNER-TVET-001 and OWNER-TRANSCRIPT-001 when a tertiary or TVET profile is proposed (LB-04 reversal); OWNER-SAAS-LIFECYCLE-001 before any profile enables BP-SAAS-RENEW-001 or BP-SAAS-PAST-DUE-001 and before the 2027-04-30 agreement end; OWNER-TRANSPORT-FAMILY-001 before any transport row is proposed; OWNER-SECURITY-FAMILY-001 (security-operations section 5.1 responsible-owner family contract) before any security-operations row is proposed; OWNER-NATIVE-SECURITY-001 (native secure storage, key custody, compromise recovery) when a native profile is proposed (mandate D3.6). Their recommended defaults are the ones recorded in this decision set (O-90-1, O-91-1, O-92-1, O-93-1, O-38-3, O-33-4, OWNER-IDENTITY-001-NATIVE-CUSTODY). Specs stop labelling them 'proposed, not raised'.
- **LB-08-COUNSEL-ENGAGE** (OWNER-ONLY). LB-08: engage qualified legal/privacy counsel (and DPO duties) in the first school's jurisdiction, sign the data-processing agreement and approve subprocessors and public texts. **Decided value:** Owner act: engage counsel memo-first the week the country is named (2026-10-16); go/no-go memo 2026-10-30; draft matrix, DPA and transfer analysis 2026-11-13; final 2026-11-27; signed by 2026-12-04 (cutover precondition C-5). Until then no real learner or staff data in any environment, staging included. Stays open, owner-only.
- **PROFILE-R1-ENVELOPE** (OWNER-ONLY). PROFILE-R1 approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope, including TRUST-R1/R2 receipts and signer identities (39 Q1, 80, 08). **Decided value:** Content as amended by LB-05 (LB-10, ADR-007-A1..A7), subject to reconciliation with the second blind LB-06-K14 review (the more conservative outcome stays): 54 rows, or 55 if the reviewer splits enrolment (J-C25), or 46 without the academic policy by 2026-11-06. The receipts are owner acts: TRUST-R1 by 2026-10-30, R1 after the reconciled second review (target 2026-11-06 to 2026-11-13), TRUST-R2 by 2026-11-16, R2 2026-11-20, plus the boot-root and release-approver keys. Until signed, ADR-007 stays Proposed and no row is ENABLED. Stays open, owner-only.
- **O-81-3** (DECIDED-PENDING-EVIDENCE). Are RTO 4 h / RPO 24 h approved? **Decided value:** Evidence-gated targets only: no RPO or RTO statement until 7 green backup nights and one real-artifact restore on the production project; then claimable only while the heartbeat is green (<= 26 h) and the restore receipt is <= 35 days old with paper dual-running; RTO replaced by the measured drill value plus 50 percent. Evidence that changes it: the 7 nights and the restore receipt (earliest about 2026-12-01).
- **TERTIARY-INSTITUTION-FACTS** (OWNER-ONLY). Institution-supplied values for tertiary/TVET (77 programme rules and ethics, 84 authorities, 87 grading/board, 88 period model, 89 Q1 timetable values, 90 Q2 grading/GPA, 91 Q1 accreditor, 92 Q1 evidence classes). **Decided value:** Not decidable here: supplied by the institution and accreditor when a tertiary or TVET profile is proposed (queued as OWNER-TVET-001 and OWNER-TRANSCRIPT-001). Until then calculations refuse rather than guess. Stays open, owner-only.
- **O-90-1** (DECIDED). Transcript issuer model, key custody and verification service (proposed OWNER-TRANSCRIPT-001). **Decided value:** Default for the queued decision: a cryptographically signed transcript (detached signature with a dedicated issuer key separate from release keys, custody under feature 80, public verification by document id and digest that reveals nothing beyond validity); any physical seal is the institution's own process on printed copies. Deferred with tertiary.
- **OWNER-ONLY-ACTIONS** (OWNER-ONLY). Owner-only actions these decisions depend on (not decidable by an agent). **Decided value:** Money, contracts, counsel, secrets, merges, GitHub billing, naming the school and per-change GE approvals stay the owner's acts, with the dates in the record (first: off-site dump copy by 2026-10-10 21:17 CDT; country by 2026-10-16; legal identity by 2026-10-23; TRUST-R1 by 2026-10-30). Stays open, owner-only.


### Open question from the cloud screens build (2026-12-23, PROVISIONAL)

- **OQ-SCREENS-90-1** (PROVISIONAL default: nobody new is admitted). May the transcript routes, gated today by role labels only, be bound to named school grants, and which route creates a transcript request? The provisional OWNER-GRANT-001 table (branch `docs/owner-grant-001-provisional-20261223`, `a43d35e025`) lists `transcript.issue` (second factor required, not held with `transcript.prepare`), `transcript.prepare` and `transcript.request.read`, each a named grant. The school-capability catalogue in `backend/src/auth/role-grants` lists none of the three, and no product route creates a `transcript_requests` row. The portal also calls `GET /university/transcripts/{enrollmentId}`, which this spec does not name and the API does not publish. Until answered, no route or screen is added.

---

## Testing Strategy & Quality Gates

| Layer | Scope for this feature | Where | Gate |
|-------|------------------------|-------|------|
| Unit (pure policy) | decision functions for every AC, no I/O | `backend/src/common/graph-transcript-gpa-policy-helper.spec.ts` | JEST via canonical backend battery |
| Service / integration | domain behaviour, concurrency, scope predicates; real PostgreSQL for compare-and-set, uniqueness and Serializable cases (existing `*.integration.spec.ts` pattern) | D3 spec files named in the Test Coverage Map | canonical backend battery (Docker), coverage 99/99/99/81 (lines/stmts/funcs/branches) |
| Contract | DTO bounds, OpenAPI document, generated TypeScript (`packages/shared`) and Dart (`packages/dart-sdk`) clients | DTO specs, `backend/openapi.json`, SDK contract checks | CI `openapi-freshness` (`cd backend && npm run swagger:export`), `scripts/check-openapi-freshness.mjs` |
| Surface (portal / native) | screens and states, denied/empty/error/offline, accessibility | D4 anchors (Vitest `pnpm --filter @brightpath/portal test`; Playwright where named; Flutter `cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test`) | portal and Flutter suites |
| Acceptance | every PRODUCT_SPEC acceptance criterion as one scenario | `backend/src/common/graph-transcript-gpa-acceptance.spec.ts` | graph D5 completion |
| Load / performance | list and batch endpoints at the profile limits on a constrained network profile | `k6/` and `load-tests/` scripts | calibrated by LB-33 / LB-34, not invented here |
| Security | wrong tenant / school / resource, stale or revoked authority, role-label-only claims, replay with changed payload, PII-in-logs scan | negative cases inside the D3/D4/D5 specs | `INV-AUTHZ-*` and `INV-VERIFY-*` clauses; semgrep ratchet |

**Mandatory gates before any "fixed" claim:** `docker info` first (a dead daemon gives a false green), then `node scripts/canonical-backend-verification.mjs run` and, immediately before reporting, `node scripts/canonical-backend-verification.mjs check`; `bash scripts/ci-local-gates.sh` (includes the `tsc` gate, which matters because ts-jest is transpile-only); lint with zero warnings; god-file caps (service <= 200, controller <= 150, portal src <= 300, flutter lib <= 200 lines); `bash scripts/semgrep-invariants-ratchet.sh` (count may not exceed `.semgrep-baseline`); `node scripts/check-migration-only-ddl.mjs` for migrations; the mutation proof (revert, watch fail, restore, watch pass) is the conformance proof for each controlling guard.

---

## DevSecOps & Supply Chain

**STRIDE (per operation family):**

| Threat | Scenario | Control |
|--------|----------|---------|
| Spoofing | forged transcript, impersonated issuer or recipient | issuer identity + key/version over exact bytes, revocation records, recipient-specific capability, relationship validation |
| Tampering | altering results, mappings, projections or issued bytes; cache manipulation | immutable mappings/projections/artifacts, content addresses, signatures, cache non-authoritative, source versions frozen |
| Repudiation | issuer or board denies a signature or decision | attributable signed issuances, immutable decisions with policy/evidence, audit in the same transaction |
| Information disclosure | transcripts to the wrong recipient, over-broad fields, recognition on public boards | purpose+recipient grants, schema minimization, short-lived capabilities, audience-limited recognition, redacted logs |
| Denial of service | mass recomputation or issuance floods | lease-fenced bounded batches, throttles, paging, queue visibility |
| Elevation of privilege | preparer also signs; cached GPA triggers standing; fee gates rights | separation of duties, standing only by decision, fee obligation never denies protected rights, guards proven by mutation |

**OWASP mapping:** OWASP API Top 10 2023: API1 BOLA (student/request/issuance ids), API3 property authorization (derived fields), API5 function-level authorization (issue/sign/decide), API6 sensitive business flows (issuance, fees), API7 SSRF (recipient delivery endpoints), API10 unsafe consumption (verification inputs). ASVS V4 access control, V6 cryptography, V8 data protection, V10 malicious code, V11 business logic.

- **SAST/DAST:** new invariants go into `.claude/semgrep/brightpath-invariants.yml` (never a one-off script) and are held by the ratchet; the PreToolUse guards (`god-files-guard`, `guard-invariants`, `guard-dangerous-bash`) are not bypassed; any DAST pass uses the authorized pentest profile against a local/non-production target only.
- **Secrets:** none in code, tests or fixtures; keys, cron secret, mail and provider credentials live in environment/secret stores with rotation per OPS-KEYS-001; test fixtures use synthetic values; logs and audit rows carry ids, never secrets.
- **Dependencies:** no new runtime dependency is expected; if one is proposed it needs licence review, maintenance status, CVE check, exact pinned version and lockfile update (pnpm / backend lockfile) before merge.
- **SBOM / signed release:** no change to the SBOM shape expected; any new package, migration or generated artifact enters the artifact manifest (ADR-007) and the build provenance; hand-edited generated files fail the freshness gates.
- **Least privilege:** workers and controllers use the narrowest service role and explicit tenant/school predicates; browser roles have no table grants on the new tables; control-plane operations are operator-only with no school-content capability.

---

## Code Quality & Consistency

- **Layering:** controller (thin, DTO-validated, Swagger-decorated) -> service (<= 200 lines) -> helper/guard (uncapped, single responsibility); errors only through `DomainException` / the registered `ErrorCode` set and the typed envelope; no ad-hoc `HttpException` strings.
- **Reuse (named):** `UniversityService.getTranscriptRequests`, `GradesTranscriptService` and `grades-transcript-aggregation.helper` (relabelled unofficial), `GradesAcademicStandingService` and `grades-academic.helper` (calculateGpaSummary retained as the unofficial calculator behind rule versions), `grades-grading-scale.service` / `grades-scale.helper`, `exhaustIdCursorPages`, `decimal` arithmetic helpers, `ExportService` and `export-*.helper` for document generation patterns, portal `GradesManager`, `ReportCardGenerator`, registrar dashboards, Flutter `grade_letter_display`; new logic in `gpa-rule-*.helper.ts`, `transcript-issuance-*.helper.ts` to respect the caps.
- **Naming:** snake_case tables/columns (Prisma/PostgreSQL), kebab-case files, `*.helper.ts` / `*-guard.ts` for extracted logic, spec files beside the unit; operation ids follow the catalogue convention assigned by LB-09.
- **Generated code:** `apps/portal/src/integrations/supabase/types.ts`, `client.ts`, `supabase/config.toml` and generated OpenAPI clients are never hand-edited; regenerate through the pinned scripts and review the whole diff.
- **Consistency with siblings:** same idempotency, pagination (<= 100), error-envelope and audit-in-transaction patterns as the neighbouring features listed under Depends on; any intentional divergence is recorded in the PR.

---

## UX Content, Design System & Accessibility

- **Design system:** MUI v7 with `sx`/`styled()` on web (no Tailwind, no other UI kit); Material 3 / Cupertino on native; shared tokens (spacing, colour, typography) from the existing theme; no new colour used as the only carrier of meaning.
- **Scale editor:** interval table with endpoint inclusivity toggles, number-line gap/overlap checker with text list of failing inputs, rounding stage select, **Activate** disabled with reasons; copy: "69.5 is not covered by any band. Add a rounding rule or a band." / "Version 2 replaces version 1 from 12 Jan. Existing grades keep version 1."
- **Transcript request:** purpose and recipient first, type chips, plain-language note "Choosing a purpose does not by itself allow sharing with another institution." Document banner: "Unofficial - interim as of 30 Jun. 2 results pending." / "Official - issued 3 Feb by <issuer>, key v3. Verify at <link>."
- **Standing:** decisions show reason, policy and appeal route; learners see support options without any public label.
- **Microcopy rules:** plain language, say what happened and what to do next, no internal ids or stack text, no blame; error text maps from the registered error code; destructive actions state their consequence before confirm.
- **Localisation / RTL:** strings externalised; English only in FIRST_SCHOOL_PORTAL_V1; layout uses logical properties so right-to-left scripts and long, multi-part names do not break; dates, numbers and currency formatted per locale from exact values.
- **Responsive / low bandwidth:** works at phone width with a 16px gutter and no horizontal page scroll; lists paged (<= 100); no large images; skeletons instead of spinners that block; data cost per screen measured on the reference constrained network.
- **WCAG 2.2 AA checks and how tested:** keyboard-only path through every action (Playwright/Vitest user-event), visible focus, focus return after dialogs, programmatic names and roles for icon buttons, status/error announced via live regions, contrast >= 4.5:1 text and 3:1 UI, touch targets >= 48 x 48 CSS px on web (UX_SPEC section 7; 24 px only as a recorded exception) and 48 dp on native, no motion-only cues; automated axe pass in the component tests plus a manual screen-reader pass recorded in the PR.

---

## Compliance & Data Governance

- **Data classes:** academic records, identity and admission numbers (child/young-adult data), standing and support data (sensitive), disclosure recipients, fee data; special-category data is not collected by default and support data is purpose-partitioned.
- **Lawful basis / roles:** the institution is controller; disclosure to a recipient needs the learner's or authorized requester's purpose-specific grant (or another lawful basis recorded in the LB-08 matrix); recognition publication needs explicit lawful authority and honours opt-out/consent.
- **Retention / deletion:** issued artifacts, signatures, verification/revocation records and decisions retained per accreditor and the LB-08 matrix; corrections supersede, never erase; rights cases inventory projections, artifacts, caches, device copies and recipient copies (cannot be clawed back; stated to the user).
- **Subject access / export / cross-border:** learners obtain their records and issuance history through the institution; transfers to foreign recipients depend on the LB-08 matrix and counsel; no compliance claim is made here.
- **Cross-links:** legal matrix, minimum fields, lawful basis, DPO duties and retention are decided in LB-08 (OWNER-LEGAL-001) and are not invented here; telemetry limits follow LB-26; exports and data return follow OWNER-EXPORT-001 and the LB-06-F12 increment. Nothing in this feature claims legal compliance in any country (CLAUDE.md rule 7); the release profile names the one country and jurisdiction it supports.

---

## Documentation & Support

- **API documentation:** Swagger decorators on every endpoint, regenerated `backend/openapi.json`, request/response examples with exact-money strings and error codes; living reference files listed under Agent implementation request.
- **Guides:** registrar guide (scales, GPA rules, issuance), board guide (standing, recognition, appeals), learner guide (requests, labels, verification), verifier guide (how to verify a transcript); **runbooks:** key compromise/rotation, wrong transcript issued, source correction after snapshot, appeal/publication race.
- **Reference:** boundary and rounding fixtures and the verification matrix are documented beside the tests.
- **Release notes / training / support:** a release-note entry per profile enablement; a one-page staff guide per enabled screen; support routes follow the OWNER-OPS-001 on-call decision (solo, school hours); runbook links are added to `docs/LAUNCH_RUNBOOK.md` when a runbook above is new.

---

## Blueprint Reconciliation

BLUEPRINT.md section 21 (GPA, transcript, academic standing, lines 5262-5487) is the source; reconciled through BP-CAND-0579..0594. The chapter preserves the nonterminal `BP-TRANSCRIPT-001` candidate and states its examples are neither universal rules nor release evidence. All 14 rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED`, with every `BP_GLOBAL_AC_001..012` cell unresolved.

### Blueprint spans behind this feature

| Requirement | Register profile / source class | Candidate | Span | BLUEPRINT.md lines | Class |
|-------------|-------------------------------|-----------|------|--------------------|-------|
| `BP-BLUEPRINT-0579-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0579` | `BP-SPAN-0974` | 5262-5267 | NORMATIVE |
| `BP-BLUEPRINT-0580-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0580` | `BP-SPAN-0976` | 5273-5278 | NORMATIVE |
| `BP-BLUEPRINT-0581-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0581` | `BP-SPAN-0978` | 5293-5299 | NORMATIVE |
| `BP-BLUEPRINT-0582-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0582` | `BP-SPAN-0983` | 5329-5334 | NORMATIVE |
| `BP-BLUEPRINT-0583-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0583` | `BP-SPAN-0984` | 5334-5344 | NORMATIVE |
| `BP-BLUEPRINT-0584-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0584` | `BP-SPAN-0986` | 5350-5353 | NORMATIVE |
| `BP-BLUEPRINT-0585-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0585` | `BP-SPAN-0988` | 5380-5383 | NORMATIVE |
| `BP-BLUEPRINT-0586-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0586` | `BP-SPAN-0990` | 5385-5395 | NORMATIVE |
| `BP-BLUEPRINT-0587-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0587` | `BP-SPAN-0991` | 5395-5398 | NORMATIVE |
| `BP-BLUEPRINT-0588-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0588` | `BP-SPAN-0993` | 5400-5412 | NORMATIVE |
| `BP-BLUEPRINT-0589-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0589` | `BP-SPAN-0995` | 5418-5424 | NORMATIVE |
| `BP-BLUEPRINT-0590-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0590` | `BP-SPAN-0997` | 5426-5432 | NORMATIVE |
| `BP-BLUEPRINT-0591-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0591` | `BP-SPAN-0999` | 5436-5441 | NORMATIVE |
| `BP-BLUEPRINT-0594-001` | FULL_SCOPE_PROPOSAL_UNAPPROVED / BLUEPRINT_DERIVED_PENDING_RECONCILIATION | `BP-CAND-0594` | `BP-SPAN-1006` | 5478-5487 | NORMATIVE |

### Contradictions and resolutions

| # | BLUEPRINT.md says | Conflicts with | Resolution |
|---|-------------------|----------------|------------|
| BR-01 | 5273-5278: the grading table is coherent only for whole-integer percentages with inclusive endpoints | Scales are stored as unversioned JSON `grade_ranges`; fractional marks accepted by the grading paths | Resolved: versioned intervals with unit and rounding stage and a gap/overlap check at activation (FR-003/FR-004). |
| BR-02 | 5293-5299: "does not ... infer that all institutions accept 0-100 marks, letters or a 4.0 scale" | `letterToPoints` falls back to a US 4.0 letter map; `standingFromGpa` defaults the scale maximum to 4.0 | Resolved: remove fallbacks; "not configured" (FR-001/FR-002). Implementation gap. |
| BR-03 | 5329-5334: GPA rule states publication states, attempted vs earned, transfer, repeats, amnesty, programme changes and rounding | `calculateGpaSummary` reduces rows with a fixed treatment (excludes ungradeable grades; no rule record) | Resolved: versioned `GpaRuleVersion`; missing element refuses calculation (FR-007/FR-008). |
| BR-04 | 5334-5344: freeze, recompute, compare with lineage, publish atomically; "a mutable cumulative_gpa cache is never the evidence authority" | `student_program_enrollments.cumulative_gpa` is read as the GPA and drives standing | Resolved: projections are authoritative; cache is display only (FR-009/FR-010). |
| BR-05 | 5385-5395: completeness and authenticity are independent axes | On-the-fly transcript is described as "official artifact" in code with no issuer/signature | Resolved: unofficial/interim labelling now; official only via signed issuance (FR-014/FR-015). |
| BR-06 | 5400-5412: "KES 500 is only a historical example"; fee separately approved exact money; cannot silently deny a protected access right | `transcript_requests.fee_paid` is a Boolean; `request_type` defaults to "official" | Resolved: fee obligation reference with exact money; no default type (FR-020). |
| BR-07 | 5426-5432: "A 2.0 threshold ... is not universal and cannot be imposed by a cached GPA or hidden automation" | `standingFromGpa` fixed fractions (3.85/4, 3.5/4, 2.0/4, 1.0/4) | Resolved: reasoned decisions under a programme rule (FR-023/FR-024); function retired. |
| BR-08 | 5418-5424 and 5436-5441: recognition is a versioned award projection; labels only when award and issuer disclosure policy both permit | The portal `useCourseCredits.getStandingLabel` renders honour labels from the standing code | Resolved: labels only from award decisions + disclosure policy (FR-021/FR-025). |
| BR-09 | 5380-5383, 5400-5412: issuer identity and key/version; digital retrieval via short-lived backend capability; e-mail carries a notice | No signing or capability issuance exists; OWNER-FILE-001 disables file operations in release 1 | OPEN for any profile enabling transcripts before the file lifecycle: official issuance unavailable. Decision ids: OWNER-FILE-001 (DECIDED for release 1), ADR-007/LB-10 (trust); a transcript-issuance successor decision is proposed as OWNER-TRANSCRIPT-001 and is not yet in the owner queue. |
| BR-10 | 5262-5267 vs release profile section 5: transcripts and GPA not collected in V1 | FIRST_SCHOOL_PORTAL_V1 excludes transcripts/GPA; grades publish to staff only | Resolved by scoping: disabled and absent in the controlled release. |

---

## Acceptance Criteria (Gherkin)

### US-90.1 — Infer no grading, transcript or fee authority

#### Scenario: An institution without transcript, grading or fee rules gets no inferred authority (`BP-BLUEPRINT-0579-AC-001`, requirement `BP-BLUEPRINT-0579-001`)
*   **Given** a tenant with no transcript issuer, grading scale or fee configuration
*   **When** a user requests a grade mapping, a GPA, an official transcript and a fee
*   **Then** each answers "not configured"
*   **And** no 4.0 scale, no fee and no official transcript authority is inferred

---

### US-90.2 — Complete, non-overlapping grading intervals with explicit input and rounding semantics

#### Scenario: Every band endpoint is verified below, on and above for integer and fractional inputs (`BP-BLUEPRINT-0580-AC-001`, requirement `BP-BLUEPRINT-0580-001`)
*   **Given** a grading scale version with declared unit, endpoints and rounding stage
*   **When** inputs immediately below, on and above every band are mapped (integer and fractional)
*   **Then** each maps deterministically to exactly one band
*   **And** a scale with a gap, an overlap or an implicit pre-rounding change is refused at activation

---

### US-90.3 — Map published results to exact grade points with immutable scale provenance

#### Scenario: A fractional result maps under the approved scale and keeps provenance after the scale changes (`BP-BLUEPRINT-0581-AC-001`, requirement `BP-BLUEPRINT-0581-001`)
*   **Given** a published fractional result mapped under scale v1
*   **When** scale v2 is activated
*   **Then** the old mapping and its provenance remain unchanged
*   **And** an unknown input unit is rejected

#### Scenario: Drafts, stale scales and client values cannot overwrite the source; corrections append (`BP-BLUEPRINT-0581-AC-001`, requirement `BP-BLUEPRINT-0581-001`)
*   **Given** a draft result, a stale scale reference and a client-supplied mapping
*   **When** each is submitted
*   **Then** none overwrites the registration or the published source
*   **And** a correction retains the original mapping and adds an attributable new version

---

### US-90.4 — Specify GPA cohort, repeats, transfer, incomplete and credit treatment explicitly

#### Scenario: GPA with repeated, transferred, withdrawn and incomplete courses follows the named rule exactly (`BP-BLUEPRINT-0582-AC-001`, requirement `BP-BLUEPRINT-0582-001`)
*   **Given** a learner with a repeat, a transfer, a withdrawal and an incomplete, and a GPA rule version naming each treatment
*   **When** the GPA is calculated, then recalculated under a second rule version
*   **Then** numerator and denominator follow the exact effective rule each time
*   **And** attempted versus earned credits, period scope, amnesty, programme change and rounding are applied as declared

#### Scenario: A missing policy element refuses the calculation instead of guessing (`BP-BLUEPRINT-0582-AC-001`, requirement `BP-BLUEPRINT-0582-001`)
*   **Given** a rule version with no repeat treatment
*   **When** a learner with a repeated course is calculated
*   **Then** the calculation is refused as incomplete naming the missing element
*   **And** no result is silently included or excluded

---

### US-90.5 — Publish deterministic content-addressed GPA projections from frozen results

#### Scenario: Replaying the same frozen set and rule gives the same content address (`BP-BLUEPRINT-0583-AC-001`, requirement `BP-BLUEPRINT-0583-001`)
*   **Given** a frozen set of published result versions and a rule version
*   **When** the projection is computed twice in different processes
*   **Then** both have the identical content-addressed digest
*   **And** a stale cached value cannot authorize a decision

#### Scenario: A correction after snapshot capture supersedes atomically with lineage (`BP-BLUEPRINT-0583-AC-001`, requirement `BP-BLUEPRINT-0583-001`)
*   **Given** a published GPA projection and a later correction of a source result
*   **When** the recompute runs, including a concurrent correction race
*   **Then** the old projection identity is retained and the recomputed version supersedes it atomically
*   **And** a concurrent correction yields a linked supersession or an explicit conflict, never mixed-source output

---

### US-90.6 — Minimize transcript fields under the approved issuer schema

#### Scenario: Extra sensitive fields beyond the approved schema are minimized out (`BP-BLUEPRINT-0584-AC-001`, requirement `BP-BLUEPRINT-0584-001`)
*   **Given** an issuer configuration requesting extra sensitive learner fields
*   **When** the transcript document is generated
*   **Then** the document contains only the approved schema fields
*   **And** the extra fields still exist in the database

---

### US-90.7 — Authenticate issuance with verifiable issuer keys, not a scanned seal

#### Scenario: A scanned seal on client-generated bytes fails official verification (`BP-BLUEPRINT-0585-AC-001`, requirement `BP-BLUEPRINT-0585-001`)
*   **Given** client-generated bytes with a scanned seal image attached
*   **When** official verification runs
*   **Then** it is rejected for lack of configured issuer/version signature evidence

#### Scenario: Valid issuer evidence verifies, and substitutions are refused (`BP-BLUEPRINT-0585-AC-001`, requirement `BP-BLUEPRINT-0585-001`)
*   **Given** an issuance signed over its exact bytes by the configured issuer key version
*   **When** verification runs, then issuer identity, algorithm or key/seal version is substituted
*   **Then** the valid case verifies; the substituted case is refused
*   **And** the retained original evidence is unchanged

---

### US-90.8 — Distinguish transcript completeness from official authenticity

#### Scenario: Every interim/final x official/unofficial combination is labelled independently (`BP-BLUEPRINT-0586-AC-001`, requirement `BP-BLUEPRINT-0586-001`)
*   **Given** transcripts in all four combinations
*   **When** each is rendered
*   **Then** no completeness state implies authenticity and no seal implies all results are final
*   **And** the as-of source set and pending, appealed and deliberately omitted results are explicitly labelled

#### Scenario: Official bytes bind issuer, time and the verification mechanism (`BP-BLUEPRINT-0586-AC-001`, requirement `BP-BLUEPRINT-0586-001`)
*   **Given** an official issuance
*   **When** its binding is inspected
*   **Then** it names issuer, exact bytes, issuance time and the verification, revocation and supersession mechanism
*   **And** completeness or a scanned seal cannot supply issuer authority

---

### US-90.9 — Authorize transcript purpose and recipient independently of expected use

#### Scenario: Purpose and recipient are re-authorized rather than assumed from the use case (`BP-BLUEPRINT-0587-AC-001`, requirement `BP-BLUEPRINT-0587-001`)
*   **Given** a requester selecting scholarship as purpose
*   **When** the recipient is substituted
*   **Then** disclosure is re-authorized for the new recipient
*   **And** choosing the purpose alone grants no external access

#### Scenario: Delivery is not acceptance (`BP-BLUEPRINT-0587-AC-001`, requirement `BP-BLUEPRINT-0587-001`)
*   **Given** an authorized delivery to a recipient
*   **When** the record is read
*   **Then** it states delivery only and makes no claim that the recipient accepted, recognized or relied on it without authentic outcome evidence

---

### US-90.10 — Issue, sign and retrieve exact transcript bytes with separate fees and correction or revocation evidence

#### Scenario: After key rotation and a source correction the old bytes still verify with their historical key (`BP-BLUEPRINT-0588-AC-001`, requirement `BP-BLUEPRINT-0588-001`)
*   **Given** an issued official transcript
*   **When** the issuer key is rotated and a source grade is corrected
*   **Then** the old bytes remain verifiable with the historical key
*   **And** their supersession status points to the corrected issuance

#### Scenario: Retrieval uses a short-lived capability and a fee never silently denies a protected right (`BP-BLUEPRINT-0588-AC-001`, requirement `BP-BLUEPRINT-0588-001`)
*   **Given** an issuance with a fee obligation and a requester
*   **When** the requester downloads
*   **Then** bytes are served through a short-lived object-specific capability; e-mail carried a notice only
*   **And** the fee is an exact-money obligation that does not deny an otherwise protected access right

---

### US-90.11 — Publish recognition only after a versioned award and lawful disclosure decision

#### Scenario: Reaching an example GPA publishes nothing automatically (`BP-BLUEPRINT-0589-AC-001`, requirement `BP-BLUEPRINT-0589-001`)
*   **Given** a student with a 3.5 GPA and no award or disclosure decision
*   **When** recognition publication is evaluated
*   **Then** no recognition and no public name or result publication occurs automatically

#### Scenario: Under an approved rule publication goes only to the authorized audience, and withdrawal blocks new disclosure (`BP-BLUEPRINT-0589-AC-001`, requirement `BP-BLUEPRINT-0589-001`)
*   **Given** an approved recognition rule with eligibility, exclusions and ties
*   **When** recognition is published, then a source result is corrected and permission is withdrawn
*   **Then** it was published only to the authorized audience
*   **And** the original award and a linked correction are retained while new unauthorized disclosure is refused

---

### US-90.12 — Separate academic standing and support from a cached GPA

#### Scenario: A changed GPA cache cannot impose probation or discontinuation (`BP-BLUEPRINT-0590-AC-001`, requirement `BP-BLUEPRINT-0590-001`)
*   **Given** a student whose cached GPA falls below an example threshold
*   **When** probation or discontinuation is demanded by automation
*   **Then** standing remains a reasoned, appealable decision under the current programme policy
*   **And** load is not silently reduced and no sample probation interval is applied

#### Scenario: An authorized standing decision carries policy, evidence, notice and appeal; support access is separate (`BP-BLUEPRINT-0590-AC-001`, requirement `BP-BLUEPRINT-0590-001`)
*   **Given** a current authorized actor and a programme rule
*   **When** a standing decision is issued
*   **Then** it records effective policy, evidence, notice and appeal
*   **And** support-plan access requires a separate minimum-purpose grant

---

### US-90.13 — Include recognition fields only when award and issuer disclosure policy both permit

#### Scenario: A held award without transcript disclosure permission stays off the transcript (`BP-BLUEPRINT-0591-AC-001`, requirement `BP-BLUEPRINT-0591-001`)
*   **Given** an approved recognition award and an issuer disclosure policy that does not authorize the field
*   **When** a transcript is generated
*   **Then** the recognition field is absent
*   **And** the private recognition projection may persist and programme completion implies no consent

---

### US-90.14 — Verify grading boundaries, transcript signing, completeness and appeal recovery before activation

#### Scenario: Boundary, rounding and credit cases each pass independently (`BP-BLUEPRINT-0594-AC-001`, requirement `BP-BLUEPRINT-0594-001`)
*   **Given** the adversarial set for bands, rounding stages, zero or missing credits and missing or withdrawn scales
*   **When** each case is run
*   **Then** each applies the exact unit/rounding rule or refuses the incomplete calculation
*   **And** the rule or source gap is signalled and the last valid projection is retained for authorized correction
*   **And** transcript activation stays blocked until every case has passed independently

#### Scenario: Snapshot races and signing/key cases produce a single-version artifact or an explicit conflict (`BP-BLUEPRINT-0594-AC-001`, requirement `BP-BLUEPRINT-0594-001`)
*   **Given** a repeat/replacement or correction race with snapshot generation, and a signing, rotation, revocation and supersession sequence
*   **When** the cases run
*   **Then** only a complete single-version artifact or an explicit conflict/incomplete result is produced
*   **And** source mismatch is signalled and reconciled to the original generation identity without mixed cohorts
*   **And** invalid or substituted issuer authority cannot validate a current issue and legitimate historical verification keeps its actual key/version
*   **And** a verification or revocation mismatch is signalled and stops affected issuance pending authorized key or artifact recovery

#### Scenario: Appeal identity, conflict and concurrent publication are handled (`BP-BLUEPRINT-0594-AC-001`, requirement `BP-BLUEPRINT-0594-001`)
*   **Given** an appeal with swapped identity, a conflicted reviewer or a claimed deadline exception
*   **When** its decision races with publication
*   **Then** only the current permitted identity, exception and reviewer are admitted with reasoned notice and immutable outcome
*   **And** the conflict is signalled and every affected standing and transcript projection is reconciled without an invented approval or erased original

---

## Test Coverage Map

Every row below is one `ac_map` entry of one graph task, in `ac_map` order; the same anchors are machine-readable in `features/anchors/BPB-TRANSCRIPT-GPA.json`. D1 is the specification trace; D2 is the pure policy helper; D3 is backend domain behaviour; D4 is the surface (controller contract, portal, native) behaviour; D5 is the cross-cutting acceptance proof.

| Scenario | Task | Requirement | AC | Executable anchor |
|----------|------|-------------|----|-------------------|
| US-90.1 An institution without transcript, grading or fee rules gets no inferred authority | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0579-001` | `BP-BLUEPRINT-0579-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.2 Every band endpoint is verified below, on and above for integer and fractional inputs | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0580-001` | `BP-BLUEPRINT-0580-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.3 A fractional result maps under the approved scale and keeps provenance after the scale changes | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0581-001` | `BP-BLUEPRINT-0581-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.4 GPA with repeated, transferred, withdrawn and incomplete courses follows the named rule exactly | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0582-001` | `BP-BLUEPRINT-0582-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.5 Replaying the same frozen set and rule gives the same content address | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0583-001` | `BP-BLUEPRINT-0583-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.6 Extra sensitive fields beyond the approved schema are minimized out | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0584-001` | `BP-BLUEPRINT-0584-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.7 A scanned seal on client-generated bytes fails official verification | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0585-001` | `BP-BLUEPRINT-0585-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.8 Every interim/final x official/unofficial combination is labelled independently | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0586-001` | `BP-BLUEPRINT-0586-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.9 Purpose and recipient are re-authorized rather than assumed from the use case | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0587-001` | `BP-BLUEPRINT-0587-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.10 After key rotation and a source correction the old bytes still verify with their historical key | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0588-001` | `BP-BLUEPRINT-0588-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.11 Reaching an example GPA publishes nothing automatically | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0589-001` | `BP-BLUEPRINT-0589-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.12 A changed GPA cache cannot impose probation or discontinuation | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0590-001` | `BP-BLUEPRINT-0590-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.13 A held award without transcript disclosure permission stays off the transcript | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0591-001` | `BP-BLUEPRINT-0591-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.14 Boundary, rounding and credit cases each pass independently | `PRODUCT-D1-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0594-001` | `BP-BLUEPRINT-0594-AC-001` | `SPEC-CASE requirement-trace` |
| US-90.1 An institution without transcript, grading or fee rules gets no inferred authority | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0579-001` | `BP-BLUEPRINT-0579-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution` |
| US-90.2 Every band endpoint is verified below, on and above for integer and fractional inputs | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0580-001` | `BP-BLUEPRINT-0580-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint` |
| US-90.3 A fractional result maps under the approved scale and keeps provenance after the scale changes | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0581-001` | `BP-BLUEPRINT-0581-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0581-AC-001 preserves mapping provenance across scale changes and rejects unknown input units` |
| US-90.4 GPA with repeated, transferred, withdrawn and incomplete courses follows the named rule exactly | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0582-001` | `BP-BLUEPRINT-0582-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy` |
| US-90.5 Replaying the same frozen set and rule gives the same content address | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0583-001` | `BP-BLUEPRINT-0583-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction` |
| US-90.6 Extra sensitive fields beyond the approved schema are minimized out | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0584-001` | `BP-BLUEPRINT-0584-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields` |
| US-90.7 A scanned seal on client-generated bytes fails official verification | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0585-001` | `BP-BLUEPRINT-0585-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0585-AC-001 rejects a scanned seal on client bytes and substituted issuer or key evidence` |
| US-90.8 Every interim/final x official/unofficial combination is labelled independently | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0586-001` | `BP-BLUEPRINT-0586-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results` |
| US-90.9 Purpose and recipient are re-authorized rather than assumed from the use case | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0587-001` | `BP-BLUEPRINT-0587-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only` |
| US-90.10 After key rotation and a source correction the old bytes still verify with their historical key | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0588-001` | `BP-BLUEPRINT-0588-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0588-AC-001 keeps old issued bytes verifiable after key rotation and source correction` |
| US-90.11 Reaching an example GPA publishes nothing automatically | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0589-001` | `BP-BLUEPRINT-0589-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision` |
| US-90.12 A changed GPA cache cannot impose probation or discontinuation | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0590-001` | `BP-BLUEPRINT-0590-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA` |
| US-90.13 A held award without transcript disclosure permission stays off the transcript | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0591-001` | `BP-BLUEPRINT-0591-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit` |
| US-90.14 Boundary, rounding and credit cases each pass independently | `PRODUCT-D2-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0594-001` | `BP-BLUEPRINT-0594-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-policy-helper.spec.ts::Graph transcript-gpa policy helper BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation` |
| US-90.1 An institution without transcript, grading or fee rules gets no inferred authority | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0579-001` | `BP-BLUEPRINT-0579-AC-001` | `JEST-CASE backend/src/grades/grades-grading-scale.service.spec.ts::GradesGradingScaleService BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution` |
| US-90.2 Every band endpoint is verified below, on and above for integer and fractional inputs | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0580-001` | `BP-BLUEPRINT-0580-AC-001` | `JEST-CASE backend/src/grades/grades-scale-active-band.spec.ts::grades scale active band BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint` |
| US-90.3 A fractional result maps under the approved scale and keeps provenance after the scale changes | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0581-001` | `BP-BLUEPRINT-0581-AC-001` | `JEST-CASE backend/src/grades/grades-academic-scale.spec.ts::grades academic scale BP-BLUEPRINT-0581-AC-001 preserves mapping provenance across scale changes and rejects unknown input units` |
| US-90.4 GPA with repeated, transferred, withdrawn and incomplete courses follows the named rule exactly | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0582-001` | `BP-BLUEPRINT-0582-AC-001` | `JEST-CASE backend/src/grades/grades-academic-standing.service.spec.ts::GradesAcademicStandingService GPA rules BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy` |
| US-90.5 Replaying the same frozen set and rule gives the same content address | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0583-001` | `BP-BLUEPRINT-0583-AC-001` | `JEST-CASE backend/src/grades/grades-official-report-weighting.spec.ts::official report weighting BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction` |
| US-90.6 Extra sensitive fields beyond the approved schema are minimized out | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0584-001` | `BP-BLUEPRINT-0584-AC-001` | `JEST-CASE backend/src/grades/grades-student-report.service.spec.ts::GradesStudentReportService minimization BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields` |
| US-90.7 A scanned seal on client-generated bytes fails official verification | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0585-001` | `BP-BLUEPRINT-0585-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::ExportService issuance authenticity BP-BLUEPRINT-0585-AC-001 rejects a scanned seal on client bytes and substituted issuer or key evidence` |
| US-90.8 Every interim/final x official/unofficial combination is labelled independently | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0586-001` | `BP-BLUEPRINT-0586-AC-001` | `JEST-CASE backend/src/grades/grades-transcript-completeness.spec.ts::GradesTranscriptService completeness BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results` |
| US-90.9 Purpose and recipient are re-authorized rather than assumed from the use case | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0587-001` | `BP-BLUEPRINT-0587-AC-001` | `JEST-CASE backend/src/university/university.service.spec.ts::UniversityService transcript requests BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only` |
| US-90.10 After key rotation and a source correction the old bytes still verify with their historical key | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0588-001` | `BP-BLUEPRINT-0588-AC-001` | `JEST-CASE backend/src/export/export.service.spec.ts::ExportService exact bytes BP-BLUEPRINT-0588-AC-001 keeps old issued bytes verifiable after key rotation and source correction` |
| US-90.11 Reaching an example GPA publishes nothing automatically | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0589-001` | `BP-BLUEPRINT-0589-AC-001` | `JEST-CASE backend/src/grades/grades-learner-visibility.spec.ts::grades learner visibility BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision` |
| US-90.12 A changed GPA cache cannot impose probation or discontinuation | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0590-001` | `BP-BLUEPRINT-0590-AC-001` | `JEST-CASE backend/src/grades/grades-academic-standing.service.spec.ts::GradesAcademicStandingService standing BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA` |
| US-90.13 A held award without transcript disclosure permission stays off the transcript | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0591-001` | `BP-BLUEPRINT-0591-AC-001` | `JEST-CASE backend/src/grades/grades-student-report.service.spec.ts::GradesStudentReportService recognition field BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit` |
| US-90.14 Boundary, rounding and credit cases each pass independently | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0594-001` | `BP-BLUEPRINT-0594-AC-001` | `JEST-CASE backend/src/grades/grades-academic-reports.service.spec.ts::GradesAcademicReportsService verification BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation` |
| US-90.1 An institution without transcript, grading or fee rules gets no inferred authority | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0579-001` | `BP-BLUEPRINT-0579-AC-001` | `JEST-CASE backend/src/grades/grades-grading-scale.controller.spec.ts::GradesGradingScaleController BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution` |
| US-90.2 Every band endpoint is verified below, on and above for integer and fractional inputs | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0580-001` | `BP-BLUEPRINT-0580-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/GradesManager.test.tsx::GradesManager scale editor BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint` |
| US-90.3 A fractional result maps under the approved scale and keeps provenance after the scale changes | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0581-001` | `BP-BLUEPRINT-0581-AC-001` | `DART-CASE apps/flutter/test/features/grades/grade_letter_display_test.dart::grade letter display BP-BLUEPRINT-0581-AC-001 preserves mapping provenance across scale changes and rejects unknown input units` |
| US-90.4 GPA with repeated, transferred, withdrawn and incomplete courses follows the named rule exactly | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0582-001` | `BP-BLUEPRINT-0582-AC-001` | `JEST-CASE backend/src/grades/grades-academic-standing.controller.spec.ts::GradesAcademicStandingController BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy` |
| US-90.5 Replaying the same frozen set and rule gives the same content address | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0583-001` | `BP-BLUEPRINT-0583-AC-001` | `JEST-CASE backend/src/grades/grades-academic-reports.controller.spec.ts::GradesAcademicReportsController BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction` |
| US-90.6 Extra sensitive fields beyond the approved schema are minimized out | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0584-001` | `BP-BLUEPRINT-0584-AC-001` | `JEST-CASE backend/src/export/export-grades.controller.spec.ts::ExportGradesController BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields` |
| US-90.7 A scanned seal on client-generated bytes fails official verification | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0585-001` | `BP-BLUEPRINT-0585-AC-001` | `JEST-CASE backend/src/export/export.controller.spec.ts::ExportController BP-BLUEPRINT-0585-AC-001 rejects a scanned seal on client bytes and substituted issuer or key evidence` |
| US-90.8 Every interim/final x official/unofficial combination is labelled independently | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0586-001` | `BP-BLUEPRINT-0586-AC-001` | `VITEST-CASE apps/portal/src/pages/grades/ReportCardGenerator.test.tsx::ReportCardGenerator labels BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results` |
| US-90.9 Purpose and recipient are re-authorized rather than assumed from the use case | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0587-001` | `BP-BLUEPRINT-0587-AC-001` | `JEST-CASE backend/src/grades/grades-student-report.controller.spec.ts::GradesStudentReportController BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only` |
| US-90.10 After key rotation and a source correction the old bytes still verify with their historical key | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0588-001` | `BP-BLUEPRINT-0588-AC-001` | `JEST-CASE backend/src/export/export-students.controller.spec.ts::ExportStudentsController BP-BLUEPRINT-0588-AC-001 keeps old issued bytes verifiable after key rotation and source correction` |
| US-90.11 Reaching an example GPA publishes nothing automatically | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0589-001` | `BP-BLUEPRINT-0589-AC-001` | `VITEST-CASE apps/portal/src/pages/university/registrar/Dashboard.test.tsx::RegistrarDashboard recognition BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision` |
| US-90.12 A changed GPA cache cannot impose probation or discontinuation | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0590-001` | `BP-BLUEPRINT-0590-AC-001` | `JEST-CASE backend/src/grades/grades-u010-role-contract.spec.ts::grades role contract standing BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA` |
| US-90.13 A held award without transcript disclosure permission stays off the transcript | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0591-001` | `BP-BLUEPRINT-0591-AC-001` | `DART-CASE apps/flutter/test/features/grades/grades_screen_test.dart::grades screen recognition BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit` |
| US-90.14 Boundary, rounding and credit cases each pass independently | `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0594-001` | `BP-BLUEPRINT-0594-AC-001` | `JEST-CASE backend/src/grades/grades-authorization-edge-cases.spec.ts::grades authorization edge cases BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation` |
| US-90.1 An institution without transcript, grading or fee rules gets no inferred authority | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0579-001` | `BP-BLUEPRINT-0579-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution` |
| US-90.2 Every band endpoint is verified below, on and above for integer and fractional inputs | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0580-001` | `BP-BLUEPRINT-0580-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint` |
| US-90.3 A fractional result maps under the approved scale and keeps provenance after the scale changes | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0581-001` | `BP-BLUEPRINT-0581-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0581-AC-001 preserves mapping provenance across scale changes and rejects unknown input units` |
| US-90.4 GPA with repeated, transferred, withdrawn and incomplete courses follows the named rule exactly | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0582-001` | `BP-BLUEPRINT-0582-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy` |
| US-90.5 Replaying the same frozen set and rule gives the same content address | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0583-001` | `BP-BLUEPRINT-0583-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction` |
| US-90.6 Extra sensitive fields beyond the approved schema are minimized out | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0584-001` | `BP-BLUEPRINT-0584-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields` |
| US-90.7 A scanned seal on client-generated bytes fails official verification | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0585-001` | `BP-BLUEPRINT-0585-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0585-AC-001 rejects a scanned seal on client bytes and substituted issuer or key evidence` |
| US-90.8 Every interim/final x official/unofficial combination is labelled independently | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0586-001` | `BP-BLUEPRINT-0586-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results` |
| US-90.9 Purpose and recipient are re-authorized rather than assumed from the use case | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0587-001` | `BP-BLUEPRINT-0587-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only` |
| US-90.10 After key rotation and a source correction the old bytes still verify with their historical key | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0588-001` | `BP-BLUEPRINT-0588-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0588-AC-001 keeps old issued bytes verifiable after key rotation and source correction` |
| US-90.11 Reaching an example GPA publishes nothing automatically | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0589-001` | `BP-BLUEPRINT-0589-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision` |
| US-90.12 A changed GPA cache cannot impose probation or discontinuation | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0590-001` | `BP-BLUEPRINT-0590-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA` |
| US-90.13 A held award without transcript disclosure permission stays off the transcript | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0591-001` | `BP-BLUEPRINT-0591-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit` |
| US-90.14 Boundary, rounding and credit cases each pass independently | `PRODUCT-D5-BPB-TRANSCRIPT-GPA` | `BP-BLUEPRINT-0594-001` | `BP-BLUEPRINT-0594-AC-001` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation` |

---

## Agent implementation request

Copy when asking an implementation agent to build this feature (`@` this file):

```text
Implement Feature 90 from @features/feature-90-transcript-gpa.md on branch `feature/90-transcript-gpa` (branch from current `dev`; PR to `dev` only).

Work graph tasks PRODUCT-D2..D5-BPB-TRANSCRIPT-GPA in order. For each, make every anchor in the Test Coverage Map and in features/anchors/BPB-TRANSCRIPT-GPA.json real: write the failing test first at the named path and full name, watch it fail, then implement, then watch it pass. Never edit a generated file by hand (Supabase types/client, supabase/config.toml, generated OpenAPI clients); regenerate through the pinned scripts (`cd backend && npm run swagger:export`) and review the whole diff.
Respect CLAUDE.md: tenant plus school/resource predicates in every backend query (Prisma bypasses RLS), validated class-validator DTOs on every endpoint, pages of at most 100, MUI v7 only on web, Flutter Material 3/Cupertino native only, no direct Supabase business-data calls from any client, no queued arbitrary HTTP mutations, god-file caps (service <= 200 lines, controller <= 150, portal src <= 300; extract helpers).
Run the canonical backend verification (`docker info` first, then `node scripts/canonical-backend-verification.mjs run` and `check`) and the relevant portal/Flutter suites before claiming anything is fixed. Record the round in scripts/masterpiece/state.json with spec_clauses.
Do not implement behaviour not in this spec. A choice marked OPEN in Blueprint Reconciliation stays unimplemented (the operation stays absent or denied at the server) until its decision id is DECIDED.
```

**Reference updates for this feature** (existing reference homes only; there is no `features/reference/` directory and the series does not create one, cross-spec convention in `features/README.md`): `backend/openapi.json` and the generated TypeScript/Dart projections (regenerated through the pinned scripts, never hand-edited) (scale, mapping, projection, request, issuance, verify, award and standing routes; error codes), `docs/database-schema.md` (scale/rule/mapping/projection/issuer/issuance/decision tables), the behaviour rules kept in this file (determinism, authenticity vs completeness, no-cache-authority rule).

### Declared implementation files

These exact paths are this feature's `implementation_paths` in `features/anchors/BPB-TRANSCRIPT-GPA.json`. The catalogue rebind adds them, with the test files under `new_paths`, to the named task's write paths (graph write scopes are exact files, so a file not listed here or in `new_paths` cannot be written). New logic goes in the named helper files so services stay within 200 lines, controllers 150 and portal files 300. If the implementation needs a file that is not listed, stop and request a catalogue rebind; do not write outside the declared paths.

- `PRODUCT-D3-BPB-TRANSCRIPT-GPA`: `backend/src/grades/transcript-gpa.controller.ts`, `backend/src/grades/transcript-gpa.helper.ts`, `backend/src/grades/dto/transcript-gpa.dto.ts`
- `PRODUCT-D4-BPB-TRANSCRIPT-GPA`: `apps/flutter/lib/features/grades/grade_letter_display.dart`, `apps/flutter/lib/features/grades/grades_screen.dart`

---

## Definition of Done

- [ ] every anchor in the Test Coverage Map and `features/anchors/BPB-TRANSCRIPT-GPA.json` implemented and passing in its canonical check (JEST via the canonical backend verification; VITEST/PLAYWRIGHT/DART as named)
- [ ] Backend, portal and native work implemented per this spec (every **FR-00N** satisfied); success criteria **SC-00N** met
- [ ] migrations applied and reversible (`supabase/migrations/YYYYMMDDHHMMSS_description.sql`, RLS enabled, `tenant_id` on tenant-scoped tables); OpenAPI (`backend/openapi.json`) and generated TypeScript/Dart clients regenerated and freshness-checked
- [ ] isolation / authorization negative tests pass (wrong tenant, wrong school, wrong resource, stale or revoked authority, role-label-only claim)
- [ ] UX states (loading, empty, error, offline or online-only, denied, conflict, stale) and accessibility (WCAG 2.2 AA) verified for every enabled screen; list pages capped at 100 rows
- [ ] each mutation of the listed transitions proven by the mutation drill: remove one controlling guard, watch the named anchor fail, restore, watch it pass
- [ ] docs and living reference updated (API, data model, behaviour) in the same PR
- [ ] graph product completion recorded for D2..D5; release-profile status updated (see Release Status); no release claim made beyond that status
- [ ] static checks prove the 4.0 fallback, `standingFromGpa` and any `cumulative_gpa`-driven decision are removed; official labelling only on signed issuances
- [ ] verification matrix (valid, scanned seal, wrong issuer/algorithm/key version, rotated, revoked, superseded) green; determinism proven across three fresh processes

---

## Out of Scope

- Grade entry, approval, publication, correction and withdrawal (the source results): BPA-ACADEMIC-PUBLICATION and the `BP-GRADE-*` rows; report cards (`BP-REPORT-CARD-ISSUE-001`) and exports (`BP-EXPORT-*`): BPB-API-COHORT-EXPORT, OWNER-EXPORT-001.
- Document issuance infrastructure, quarantine and capabilities: BPB-API-FILE-ISSUANCE, [feature-95](feature-95-workflow-files-offline-jobs.md); issuer key ceremony, rotation and custody: ADR-007, BPB-SECURITY-KEYS-SUPPLY-CHAIN, the release-authority lane.
- Payment collection and refunds for transcript fees: BPA-FINANCE-COLLECTION, BPB-PROVIDER-MONEY-MESSAGES-IDENTITY.
- Competency award and placement outcome rules that feed a transcript: [feature-91](feature-91-tvet-competency.md), [feature-92](feature-92-tvet-placement.md); registration, credits and examination: BPB-TERTIARY-REGISTRATION, BPB-TERTIARY-EXAMINATION; admission and progression decisions: BPB-TERTIARY-ADMISSION-PROGRESSION.
- Public posting boards or recognition publication channels beyond the authorized audience decision; alumni outcomes and employer verification: BPB-ALUMNI-OUTCOMES-INTERNATIONAL.
- Any default scale, GPA treatment, threshold, fee or honours label (all per-institution versioned data).

---

## Release Status

- FIRST_SCHOOL_PORTAL_V1: none of the 14 rows is enabled; transcripts, GPA and competency records are not collected, report cards and exports are disabled, and grade publication is staff-only. The existing on-the-fly transcript/GPA routes must be absent, denied or relabelled unofficial in that profile.
- Waiting on owner decisions: a tertiary release profile and institution, the institution's scale/rules/issuer schema, issuer trust and key custody (ADR-007, LB-10), file/issuance policy (OWNER-FILE-001 successor), counsel on disclosure and fees (LB-08); proposed decision id OWNER-TRANSCRIPT-001.
- Post-launch / full-scope: all projection, issuance, verification, recognition and standing behaviour.

**Activation blockers from the register (generated).** 14 of the 14 owned rows carry at least one `PENDING` global cell (table under Requirements); each such row stays unapprovable and unactivatable until its cells are dispositioned (BP-GLOBAL-AC-013). `FIRST_SCHOOL_PORTAL_V1` is a DRAFT, unapproved profile with activation state `NOT_LISTED`, so a list-A row is only "proposed ENABLED (draft, unapproved)" until PROFILE-R1 approval and the ADR-007 signed envelope admit it; nothing in this file is ENABLED today.

---

## Masterpiece Conformance

Guiding question: if this spec is followed strictly, does it produce the PRODUCTION-COMPLETE outcome defined in `docs/architecture/MASTERPIECE_WORKFLOW.md`? Answer: only together with the evidence, owner actions and observation window below; repository work alone ends at VERIFIED / CODE-CONVERGED and is reported as FIXED-NOT-LIVE where an owner action remains. This section claims nothing is implemented, enabled, lawful or healthy today.

### 1. Specification integrity

**Objective evidence that this spec is the correct, current, complete-enough expression of the intended outcome:**

- FRs cite the 14 requirement ids and scenarios cite all 14 acceptance ids; BLUEPRINT.md section 21 (5262-5487) and candidates BP-CAND-0579..0594 are listed with classes; the chapter itself states its examples are non-normative.
- Current-state deltas (4.0 fallback, `standingFromGpa`, `cumulative_gpa` cache, unversioned `grade_ranges`, on-the-fly "official" transcript, Boolean `fee_paid`) were read from `grades-academic.helper.ts`, `grades-academic-standing.service.ts`, `grades-transcript.service.ts` and `schema.prisma` on 2026-10-09.
- Scope claims (transcripts, GPA, exports out of FIRST_SCHOOL_PORTAL_V1; LB-07-ACADEMIC no invented scale) come from the release profile and OWNER_DECISIONS_2026-10-07.md.

**Evidence that would prove the specification wrong (falsifiers):**

- A real tertiary institution's GPA or grading rules cannot be expressed in the versioned rule model (for example weighted course-level adjustments), or its issuer insists on a physical-only seal with no cryptographic verification.
- Recipients (other institutions or sponsors) cannot verify the chosen signature mechanism, making official issuance impractical in the target country.
- Determinism fails across environments (numeric precision) in the three-fresh-process test.
- Independent review finds a way to produce an unsigned "official" artifact, to decide standing from the cache, or to disclose to an unauthorized recipient.

### 2. Implementation conformance

Trace per requirement (approved outcome -> reviewed requirement -> acceptance criterion -> decision -> implementation boundary -> independent evidence -> production signal -> recovery control):

| Requirement | Acceptance criterion | Decision record | Implementation boundary | Independent evidence (D5 anchor) | Production signal | Recovery / containment |
|-------------|----------------------|-----------------|-------------------------|----------------------------------|-------------------|------------------------|
| `BP-BLUEPRINT-0579-001` | `BP-BLUEPRINT-0579-AC-001` | `DECISION::BP-BLUEPRINT-0579-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0580-001` | `BP-BLUEPRINT-0580-AC-001` | `DECISION::BP-BLUEPRINT-0580-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0581-001` | `BP-BLUEPRINT-0581-AC-001` | `DECISION::BP-BLUEPRINT-0581-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0581-AC-001 preserves mapping provenance across scale changes and rejects unknown input units` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0582-001` | `BP-BLUEPRINT-0582-AC-001` | `DECISION::BP-BLUEPRINT-0582-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0583-001` | `BP-BLUEPRINT-0583-AC-001` | `DECISION::BP-BLUEPRINT-0583-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0584-001` | `BP-BLUEPRINT-0584-AC-001` | `DECISION::BP-BLUEPRINT-0584-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0585-001` | `BP-BLUEPRINT-0585-AC-001` | `DECISION::BP-BLUEPRINT-0585-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0585-AC-001 rejects a scanned seal on client bytes and substituted issuer or key evidence` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0586-001` | `BP-BLUEPRINT-0586-AC-001` | `DECISION::BP-BLUEPRINT-0586-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0587-001` | `BP-BLUEPRINT-0587-AC-001` | `DECISION::BP-BLUEPRINT-0587-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0588-001` | `BP-BLUEPRINT-0588-AC-001` | `DECISION::BP-BLUEPRINT-0588-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0588-AC-001 keeps old issued bytes verifiable after key rotation and source correction` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0589-001` | `BP-BLUEPRINT-0589-AC-001` | `DECISION::BP-BLUEPRINT-0589-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0590-001` | `BP-BLUEPRINT-0590-AC-001` | `DECISION::BP-BLUEPRINT-0590-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0591-001` | `BP-BLUEPRINT-0591-AC-001` | `DECISION::BP-BLUEPRINT-0591-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |
| `BP-BLUEPRINT-0594-001` | `BP-BLUEPRINT-0594-AC-001` | `DECISION::BP-BLUEPRINT-0594-001` | `PRODUCT-D3-BPB-TRANSCRIPT-GPA` / `PRODUCT-D4-BPB-TRANSCRIPT-GPA` | `JEST-CASE backend/src/common/graph-transcript-gpa-acceptance.spec.ts::Graph transcript-gpa acceptance BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation` | `transcript_issue_total`, `transcript_verify_total{result}`, `gpa_rule_incomplete_total`, zero unsigned official artifacts, zero standing decisions from cache | supersede or revoke an issuance with linkage; recompute projection; rotate or revoke issuer key; restrict the tenant |

**Detect, contain, reverse:** detect through the verification/issuance signals and the projection-rebuild comparison; contain by revoking the issuance or issuer key and removing transcript operations from the profile; reverse by superseding with a corrected issuance (originals stay verifiable with historical keys) and recomputing projections from frozen results.

### 3. Completion path

| State | What makes it true for this feature |
|-------|--------------------------------------|
| IMPLEMENTED | D2-D5 code and migrations written on `feature/90-transcript-gpa`; every anchor exists at its named path and full name |
| VERIFIED | all anchors green on the exact tree under the canonical backend battery (and portal/Flutter suites where named); mutation drills recorded; coverage gate unchanged |
| CODE-CONVERGED | the content-addressed zero anchor and the INV-VERIFY-053 stopping condition (MASTERPIECE_WORKFLOW.md) at the unchanged commit H (`MASTERPIECE_WORKFLOW.md`); learning may change the contract only before the zero anchor |
| RELEASE-READY | the exact artifact, expand-only migrations, issuer key custody and verification service evidence, boundary and determinism suites, recovery rehearsals (key rotation, wrong issuance, source correction) and security negatives are ready; not applicable to the controlled first-school release |
| PRODUCTION-COMPLETE | after a profile enables transcripts, request -> issue -> verify -> retrieve and GPA/standing journeys are healthy through the observation window with owned follow-ups |

**FIXED-NOT-LIVE rule:** any item below that needs an owner or provider action is listed with its owner and is never reported as deployed or closed until that action is evidenced:

- Name the tertiary institution and supply its scale, GPA rule, issuer schema, completeness rule, fee, recognition and standing policies - owner: institution + product owner (proposed OWNER-TRANSCRIPT-001).
- Decide issuer model and key custody/verification service; accept ADR-007 and the LB-10 trust decisions - owner: accountable owner + counsel.
- Decide file/issuance policy for private documents (OWNER-FILE-001 successor) and disclosure/fee rules (LB-08) - owner: product + counsel.
- Sign PROFILE-R1/R2 for any profile enabling these rows - owner: accountable owner.

**Observation window (cross-spec convention).** For `FIRST_SCHOOL_PORTAL_V1` the controlled-release observation window is 28 days from S3 (the first qualifying teaching day under LB-06-F13, planning 2027-01-11) to S3+28, with paper dual-running and the solo on-call of OWNER-OPS-001-ONCALL; for a row that profile does not enable, PRODUCTION-COMPLETE means the server denial proof stays healthy through that window. A later profile names its own window in its approved profile (planning default 28 days). Platform RPO/RTO follow the OWNER-OPS-001-TARGETS evidence gate (README cross-spec conventions).
