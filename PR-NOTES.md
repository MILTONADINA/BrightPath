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
- The projection still reads the legacy grading_systems.grade_ranges for letter
  points (loadGradeRanges in gpa-projection.service.ts). The CTO 08:34 instruction
  to read the versioned scale instead, with a spec that changing grade_ranges does
  not change a projection, is NOT done.

Open (no commit delivers the row; the spec test named after the row id does not exist):

- FR-021 (versioned award projection)
- FR-026 (pre-activation evidence set)
- FR-028 (issuer authority validation, revocation-mismatch stop, appeal model)
- US-90.10, US-90.11, US-90.12, US-90.14

Rows marked done above were not all re-run in this round. The CI gates and the
canonical verification are the authority for them, not this file.
