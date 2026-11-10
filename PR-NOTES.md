# PR notes: transcript and GPA (feature-90)

Branch: feature/p5-s90-20261110. Spec: features/feature-90-transcript-gpa.md.
This file records what the branch does not close, owner values, row status and
corrections to earlier commit messages. Row status below is the commit history
plus what was re-run in the round that wrote this file; nothing here is
release readiness.

## Spec gaps (spec silent; not decided by code)

1. Historical verification after revocation needs an effective time. Verification
   after a revocation keeps refusing. The spec does not say how an artifact signed
   before the revocation is judged historically.
2. Physical custody and receipt. FR-019 says physical issue "MUST record
   custody/receipt where required"; the spec does not say where it is required.
   Per CTO 09:14, custody is not required. The spec-level question stays open.
3. Artifact format. The spec names no format. Issued bytes are canonical JSON
   (sorted keys, see buildIssuanceArtifact in backend/src/grades/transcript-issuance-state.helper.ts).

## Owner values (required configuration, no default)

- TRANSCRIPT_RETENTION_MS: retention window for issued transcripts. Unset, blank,
  non-integer or non-positive refuses with 422 TRANSCRIPT.TTL.NOT_CONFIGURED.
- TRANSCRIPT_RETRIEVAL_TTL_MS: lifetime of a retrieval capability. Same refusal.

The values are owner items. Do not ship 14 days or 5 minutes as defaults.

## Decisions recorded from CTO review

- No bulk-publish route. Published-only is the spec rule; there is no real school
  data before ship to publish.
- Public verify is built and stays release-gated (dark).
- Issuer keys are tenant-level; reads and issuance carry the school predicate.
- Production signer stays UnconfiguredTranscriptSigner (503). Tests use a sandbox
  signer with a key generated at test time.

## Commit message corrections

- 82aa2144b (FR-016 US-90.9): its message says "12 tests". The true count is 9
  service and route tests in backend/src/grades/transcript-disclosure-fr016.spec.ts
  (grep of it/test calls, HEAD and 82aa2144b) plus 3 pglite tests in
  supabase/migrations/tests/fr016_transcript_disclosure_grants.test.mjs. Commit not
  rewritten; this note is the correction. The correction is also in the message of
  the commit that adds this file.
- 726bd6af6 (FR-018 FR-019 TTL): its message says "transcript-ttl-config.spec.ts,
  transcript-issuance-fr018.spec.ts, transcript-retrieval-fr019.spec.ts and
  transcript-request-school-scope.spec.ts -> 4 suites, 36 passed" and that
  transcript-retrieval-fr019.spec.ts "had failed since ef0eb1eb7".
  - Verified at HEAD this round: the same 4 suites -> "Tests: 36 passed, 36 total".
  - NOT verified at ef0eb1eb7. Running it there would need a checkout, which this
    job does not allow. The "had failed since ef0eb1eb7" part is therefore
    unverified and is withdrawn from this note as a fact.

## Row status

Done per commit history (each row has a commit with its ID in the subject or body;
re-run only where stated):

- FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010,
  FR-011, FR-012, FR-013, FR-014, FR-016, FR-017, FR-018, FR-019, FR-020, FR-022,
  FR-023, FR-024, FR-025, FR-027
- US-90.1, US-90.2, US-90.3, US-90.5, US-90.6, US-90.7, US-90.8, US-90.9, US-90.13
- Helper wiring: transcript-issuance-state.helper (startTrail/advanceTrail wired
  through transcript-issuance.service.ts); ISSUANCE_STATES and p2002 unexported
  (55be540af, no external caller); fakePrisma and makeTable used by the
  FR-012/013/018/019 specs.

Rounds after this file was first written:

- US-90.4 (c0cebcc9f): the projection applies the named rule (applyGpaRule in
  gpa-rule-apply.helper.ts). Closed per-element vocabulary (GPA_RULE_VALUES) is
  enforced at activation and on read (GPA.RULE.INVALID_VALUE). Spec test:
  backend/src/grades/us-90-4-gpa-rule-application.spec.ts, 8 tests (the commit
  body says 7; the true count is 8 — this note is the correction; the commit is
  not rewritten).
- FR-015 (dfdfe0c4e): GET /grades/transcript-issuances/:id/record recomputes the
  digest and re-verifies the signature against the bound key version. Spec test:
  backend/src/grades/transcript-official-record-fr015.spec.ts, 6 tests.
  Not closed by it: an approved verification-mechanism catalogue beyond ed25519;
  revocation status at issue time (see spec gap 1).
- The projection read the legacy grading_systems.grade_ranges for letter points.
  DONE in d6f01abaf (CTO 08:34): the projection reads the versioned scale in force
  (gpa-scale-points.helper.ts). A band label is the letter it grades; a label that
  two bands share is unmapped and refused. Proof: gpa-projection-fr009.spec.ts,
  "FR-010 changing legacy grade_ranges does not change a projection" and
  "FR-010 a letter that two scale bands both label is unmapped and refused".
  Points are still carried as JS numbers in the calculation path (pre-existing);
  they are exact decimal only in the frozen rows.

- FR-021 (aacb3f712): versioned award rules (transcript_award_rules) with every
  element from a closed vocabulary, and append-only award projections
  (transcript_award_projections) derived from the learner's latest award decision.
  No GPA input. Recognised only when approved and consent granted; audience exact.
  Proof: award-projection-fr021.spec.ts (15), fr021_transcript_award_rules.test.mjs (4).

- FR-026 (58fa794a7): GET grades/transcript-activation-evidence runs one case per
  FR-026 family in-process against the real helper. Not proven in-process, so
  reported not_evidenced and blocking: snapshot repeat/correction races, and appeal
  identity/conflict/publication races (both need concurrent database state).
  Activation is blocked by this report. Issuance does NOT yet consult it. Proof:
  transcript-activation-evidence-fr026.spec.ts (5).

- FR-028 (cf0e79d9e): appeal filing and reasoned, immutable outcome
  (academic_standing_appeals). Late filing needs a recorded exception the decider
  cannot approve; a reviewer who filed or decided is refused. Proof:
  academic-standing-appeal-fr028.spec.ts (15), fr028_academic_standing_appeals.test.mjs (5).
  The FR-028 issuer-authority clause is covered by the existing specs
  transcript-verify-fr012.spec.ts and transcript-issuance-fr018.spec.ts. They were
  not re-run in that commit.

Rounds after the above (this round):

- US-90.10 (08908d4ad): the issuance record now reports superseded_by (read from the
  successor row; the issued row is never modified) and verification.key_state.
  Proof: us-90-10-issue-rotate-correct.spec.ts, 3 tests (rotation + source correction,
  revoked key, retrieval with an outstanding exact-money fee).
- US-90.11 (fc55cebfb): award decisions and the recognition-fields read carry the
  school predicate; publish allowed REGISTRAR in the route but refused it in the
  service, now fixed. Proof: us-90-11-recognition-publication.spec.ts, 4 tests.
  Not done: GET students/:id/award-projections (list) still uses
  assertStudentGradeAccess, which refuses a registrar although the route admits one.
- US-90.12 (acb901cba): standing decisions require a current role row at the
  learner's school that is a deciding staff role; support grant, revoke, plan write
  and plan read carry the school predicate. Proof: us-90-12-standing-not-from-gpa.spec.ts,
  5 tests.
- US-90.14 (66e9afb03): lost issuance races become 409 TRANSCRIPT.ISSUANCE.CONCURRENT;
  appeals need current school staff; each activation case runs independently.
  Proof: us-90-14-adversarial-activation-set.spec.ts, 11 tests.
  NOT closed in the runtime sense: the report still lists FR026.snapshot.repeat_correction_race
  and FR026.appeal.identity_conflict_and_publication_race as not_evidenced, so activation
  stays blocked. The race tests model the unique keys in memory; no database-backed
  concurrent run exists. Issuance does not consult the report.
- Test helpers: transcript-issuer-key-fake.spec-helper.ts (makeTable, fakePrisma) and
  transcript-issuance-fixture.spec-helper.ts are used only by specs. They are test
  fixtures, not production code, so they have no production caller by design.
  The key-fake helper had lint:ci errors (require-await, any); fixed in 66e9afb03.
- openapi.json was not regenerated: no controller or DTO changed this round, and
  npm run swagger:export needs service environment values that this job may not read
  (the build step itself passed: "PASS: backend build artifact is complete").

Still open:

- US-90.7 and the earlier rows are as listed above; no row from the brief is without a
  spec test named after its id, except the caveats stated for US-90.11 (award list read)
  and US-90.14 (database-backed race evidence).
- FR-028 learner and guardian filing: no learner-to-user link in the schema; P3 (LB-08).

Open questions for the CTO:

1. Letter-to-band mapping (d6f01abaf): a band label is taken as the letter the scale
   grades. The spec does not say how a letter maps to a band. Confirm, or name the field.
2. FR-026 gate (58fa794a7): should official issuance refuse until the race families
   are proven with database-backed evidence? Today the report is advisory.
3. FR-021 (aacb3f712): when no rule or no decision exists, the publish request is
   refused with 422 and no row is written. The spec does not say whether a withheld
   row should be recorded in that case.
4. FR-028 (cf0e79d9e): the appeal filer is staff only. Who may file for a learner
   until P3?
5. US-90.14: the two race families are not_evidenced at runtime. Is a pglite or
   database-backed concurrent run required before the report may say passed?
6. Award projection list read (US-90.11): registrar is on the route but refused by
   assertStudentGradeAccess. Add registrar to the grade-read leadership set, or give
   the route its own staff check as standing decisions now have?

Rows marked done above were not all re-run in this round. The CI gates and the
canonical verification are the authority for them, not this file.
