# Stack P custodian — offline implementation receipt

Scope: gate-stackp-custodian, INV-SEC-266. This is transport-double evidence,
not a live stack rehearsal, release admission, canonical backend convergence or
owner approval. No Docker invocation, stack request, build or migration was
performed by this job. The later live sequence is in the practice README's
"Custodian run" section.

## Specification integrity and implementation boundary

The approved task replaces the old capture dependency recorded in
`docs/evidence/practice-publication-driver-20261215.md` with a fresh identity on
fresh P volumes. Scope is extracted from the frozen rehearsal source, never
independently configured. The runner uses one private stdin/stdout pipe for
stack preparation, minimal child environment projection, fixed output, and no
filesystem persistence. The temporary development overlay permits BFF factor
readback before the same in-memory custodian waits for production-mode boot.

Two source-bound clarifications matter for the later job:

- The real hosted entry function requires --provider-factor-id in addition to
  the abbreviated task command (backend/scripts/bootstrap-hosted-operator.mjs,
  lines 23-43). It is invoked in-process with captured callbacks, not via OS argv.
  That function verifies the factor and reads its committed grant/binding targets.
- GoTrue supplies the actual TOTP secret in its enrolment reply. The implementation
  uses that authoritative secret, not a locally generated replacement seed.
  node:crypto generates the fresh email/password and temporary bootstrap
  confirmation, and computes the verification code. This is a deliberate
  distinction from the task's literal "TOTP secret ... with node:crypto" wording;
  it preserves the requirement that rehearsal consume the enrolled base32 secret.
  Web-session factor_ref is the application's binding reference, not the provider
  factor UUID (backend/src/auth/web-ceremonies/mfa-ceremony.helper.ts:238-241).
  The helper checks the sole served reference against the hosted binding result.

Detection/containment: any absent input, unsuccessful/uncertain provider/grant
step, malformed pipe result, mismatched binding or child failure yields only
PRACTICE_CUSTODIAN_REFUSED, exit 1. No new intent/identity retry is performed.
After an uncertain live attempt, stop and reconcile; there is no persisted
credential recovery and no same-stack rebootstrap. A live job must independently
verify served first-school behavior and the public signed school scope.

## Commands and observed results

Final focused command:

    node --test deploy/selfhost/tests/custodian-run.test.mjs deploy/selfhost/tests/publication-driver.test.mjs deploy/selfhost/tests/image-pins.test.mjs

Exit 0; tests 22, pass 22, fail 0, cancelled 0, skipped 0, todo 0.
The custodian population is seven tests; publication is five and image pins ten.
An earlier run before gate registration had 21 passes / one failure:
"FAIL: deploy/selfhost/tests/custodian-run.test.mjs is not run by gate [71]; add it with its literal path."
Registration repaired that failure without weakening the census or its floor.

    node scripts/check-spec-traceability.mjs

Exit 0; PASS. Output:
"spec traceability: 520 clauses, 108 gates, 505 mechanical, 13 PROCESS, 0 UNENFORCED, 518 falsifiable / 0 not, 518 justified".

    bash -n scripts/ci-local-gates.sh
    git diff --check

Each exit 0 (one check each). Three new practice modules also passed node --check.
The CI script change is exactly one census case plus a seven-test floor and its
failure propagation. The frozen rehearsal and publication driver are untouched.

## Mutation proofs

    node deploy/selfhost/practice/custodian-mutation-proof.mjs

Exit 0 for the proof harness. The harness uses an in-memory Node module load
hook: no working-tree file is mutated, no raw failing output is forwarded, and
no generated value reaches its diagnostics. Each selected mutant exited 1
with exactly one failed test; the unmodified run then exited 0, pass 7, fail 0.

Guard removed/bypassed -> failing test substring:

- argv custody (add password to driver argv) -> "argv excludes".
- memory-only persistence (attempt filesystem write) -> "filesystem write instrumentation".
- fixed output (forward child stdout) -> "stdout and stderr never".
- HTTP refusal guard -> "missing or refused step".
- pinned cwd -> "runner scope matches".
- factor verification before grant -> "account factor verification grant readback".
- exact environment projection -> "account factor verification grant readback".
- action allowlist -> "invalid action and unavailable".

Final proof output:

    RESTORED custodian-run exit=0 pass=7 fail=0

No acceptance floor, baseline, ratchet or existing assertion was reduced.

## CTO review (02:35 CST, 2026-12-15)

The dispatcher's REJECT came from its mutation re-check reading the harness's
exit 0 as "no failure"; rerun by the CTO, every mutant failed its targeted test
(exit 1, fail 1) and the restored suite passed. Two changes were made in review:

- Served-request evidence: the runner discarded all driver stdout, which would
  leave the live rehearsal without its served-request ledger. It now forwards
  only the frozen driver's three fixed evidence shapes (every driver path is a
  route plus record ids; tokens and passwords travel in bodies), drops any
  matching line that contains an operator input, and still never forwards
  stderr or exception text. INV-SEC-266 now states exactly this.
- Frozen source rewrite: the two `.replace` calls on the hosted grant CLI now
  refuse unless each target occurs exactly once, instead of silently doing nothing.

Two tests and two mutants were added; the gate [71] floor rose from 7 to 9 and
the harness compares against the declared test count.

    node --test --test-concurrency=2 deploy/selfhost/tests/custodian-run.test.mjs deploy/selfhost/tests/publication-driver.test.mjs deploy/selfhost/tests/image-pins.test.mjs

Exit 0; tests 24, pass 24, fail 0.

    node deploy/selfhost/practice/custodian-mutation-proof.mjs

Exit 0; 10 of 10 mutants EXPECTED_FAILURE (adds "evidence": forward every
driver line -> "driver evidence forwards only"; "once": unchecked rewrite ->
"rewrite refuses when a target"); RESTORED custodian-run exit=0 pass=9 fail=0.

    node scripts/check-spec-traceability.mjs

Exit 0; PASS (520 clauses, 518 justified).

## Follow-up from the independent verifier (2026-12-15)

The isolated verifier of `fc8d152c87` returned ACCEPT and asked for one
hardening step before the live run: the `code=` field accepted any token
shape. The driver prints `json.error.code`, falling back to `json.code`, so a
success body's own `code` (for example a numeric one-time code) could have
reached the transcript. The runner now rebuilds each served-request line and
forwards the code only in error-code shape (`none`, or UPPER_SNAKE segments
joined by dots, at most 64 characters); any other value becomes `withheld`, so
the request itself stays on the record. A line that still contains an operator
input is dropped, as before. One test and one mutant were added; the gate [71]
floor rose from 9 to 10.

    node --test --test-concurrency=2 deploy/selfhost/tests/custodian-run.test.mjs deploy/selfhost/tests/publication-driver.test.mjs deploy/selfhost/tests/image-pins.test.mjs

Exit 0; tests 25, pass 25, fail 0.

    node deploy/selfhost/practice/custodian-mutation-proof.mjs

Exit 0; 11 of 11 mutants EXPECTED_FAILURE (adds "code": forward any code ->
"withholds a code field"); RESTORED custodian-run exit=0 pass=10 fail=0.

    node scripts/check-spec-traceability.mjs

Exit 0; PASS.
