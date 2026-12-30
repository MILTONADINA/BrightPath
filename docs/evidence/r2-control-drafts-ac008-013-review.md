# R-C2: response-control drafts, AC-008–013

Status: REVIEW RECORD ONLY — PARTIAL evidence; independence NOT ESTABLISHED. No
applicability decision, canonical cell settlement, signature, preflight
completion, code-convergence claim or release approval is made by this record.

Scope: roadmap item 11, R-C2; register line 793, AC-008–013; all six cells
remain PENDING.

## Scope and source binding

- Roadmap item 11, R-C2: review the six control-draft cells for
  `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001`, register line 793, `BP_GLOBAL_AC_008`
  through `BP_GLOBAL_AC_013`. This advances the bounded review/evidence record,
  not completion of roadmap item 11 or any of its applicability obligations.
- Reviewed source: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`; both `HEAD` and
  `origin/dev` resolved to those bytes before this documentation change. Branch:
  `feature/p11-r2-control-ac008-013-review-20261206`; initial
  `git status --short` emitted no paths.
  `date -u '+REVIEW_RUN_UTC=%Y-%m-%dT%H:%M:%SZ'` returned
  `REVIEW_RUN_UTC=2026-12-07T07:03:57Z` during this review.
- Canonical target is `profile_id=PILOT_TEMPLATE_UNAPPROVED`,
  `disposition=PENDING_INDEPENDENT_SEMANTIC_REVIEW`, not an admitted
  `FIRST_SCHOOL_PORTAL_V1` profile. The first-school packet is the proposed
  downstream context, not a replacement for that register identifier.
- The six drafts below,
  `docs/evidence/r2-response-control-evidence-20261202.md`, the per-ID
  traceability draft, and the actual test/helper implementations were read.
  Requirements: `docs/product/PRODUCT_SPEC.md:714-723`, `:745-762`, `:803-808`.
  Evidence limits: `docs/architecture/MASTERPIECE_WORKFLOW.md:409-448` and
  `docs/audit/VERIFICATION.md:22-59`.
- In the cell reviews, “cell draft” means the matching file in the provenance
  table; “response-control evidence” means the later evidence note named above;
  `FIRST_SCHOOL_PORTAL_V1.md` means
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`. Source line
  citations refer to the reviewed commit, not to a later mutable packet.
- Out of scope: line 793 AC-001–007; register lines 790–792 (rows 55/50/51);
  rows 16/17 (register lines 5/6); BP-RECON-001 disposition/admission-contract
  review; owner questions D1–D3 and 10/19; any other roadmap item. Companion
  absence tests run below are preservation diagnostics, not an AC-005/006
  review.

## Drafter/reviewer provenance, established before review conclusions

Reviewer identity supplied by this task: Codex `gpt-6.1-sol`, fresh session, job
`20261207-005601-codex-p11-r2-control-ac008-013-review`. This is task-supplied
reviewer provenance, not a repository attestation of an independently verified
engine difference.

Command:
`git log --format='%H%nAuthor: %an <%ae>%nAuthorDate: %aI%nCommitter: %cn <%ce>%n%B' -- <the six draft paths below>`.
It returned one draft commit:

- `710af41dd32a693bdb6c34a333c2759e012586d5`
- `Author: Milton Adina <MILTONADINA@users.noreply.github.com>`
- `AuthorDate: 2026-12-02T11:33:35-06:00`
- `Committer: Milton Adina <MILTONADINA@users.noreply.github.com>`
- `docs(profile-r2): draft unsigned per-cell receipts for the owed items 1 and 2`

Each draft at line 6 names branch `docs/r2-receipts-drafts-20261202` and source
`8a802896ea`. Neither those draft provenance fields nor their commit message
identifies a drafting job, agent session or engine. A shared Git author and a
historical branch do not attest which agent session drafted a cell. Consequently
no distinct-session or different-engine independence is claimed for any cell.
The fresh review can be retained, but does not satisfy an independence gate
until its drafter/session provenance is supplied and checked.

All paths in the following table are under
`docs/product/receipts/drafts-20261202/`. SHA-256 values came from
`shasum -a 256 <the six draft paths>` in this session; they identify reviewed
text, not a production artifact or an approval.

| Cell   | Draft file                            | SHA-256                                                            | Independence                 |
| ------ | ------------------------------------- | ------------------------------------------------------------------ | ---------------------------- |
| AC-008 | `CELL-793-AC-008-BP-GLOBAL-AC-008.md` | `c884ce86ae203033c0ae790423e80dfdd725cd298454036663568330c027cc7f` | independence NOT ESTABLISHED |
| AC-009 | `CELL-793-AC-009-BP-GLOBAL-AC-009.md` | `4981d7f7bf0c31aa1dc36f5b66a2f62106bac3be55568b2f7e4b8f154d7ec534` | independence NOT ESTABLISHED |
| AC-010 | `CELL-793-AC-010-BP-GLOBAL-AC-010.md` | `1f1af8f455fe229901ca770684decc42f388b6622950c6512d530f3ff7020312` | independence NOT ESTABLISHED |
| AC-011 | `CELL-793-AC-011-BP-GLOBAL-AC-011.md` | `d27670932b8e094ef43b914c83db28fbd43e1e13ebd59e911ee42057f6e80d4a` | independence NOT ESTABLISHED |
| AC-012 | `CELL-793-AC-012-BP-GLOBAL-AC-012.md` | `733579d52726e0eb9550742ca122dc32d3b3b08dbc7b8bb50450aae307fd2353` | independence NOT ESTABLISHED |
| AC-013 | `CELL-793-AC-013-BP-GLOBAL-AC-013.md` | `dcd79424402acda820899e74b75546c642a8140a93ef3a7db329b7e1b1916682` | independence NOT ESTABLISHED |

The later response-control evidence note has separate commit provenance:
`56baef01ea58fd9d2745dbeacb09ebc80e32b23a`, author Milton Adina, author date
`2026-12-02T13:06:12-06:00`. Its line 7 distinguishes a prior worker commit
`3ac3dabea1` from subsequent commits, but does not identify the agent session or
engine behind each reviewed cell. That note's historical test/mutation outputs
are not fresh results for this review.

## Fresh execution

All commands below ran against the source commit above. No dependency install,
remote service probe, Docker run, migration apply or production activation was
used. The HTTP specs exercise a local Nest/Supertest fixture with doubled
provider and database boundaries, not live Supabase. Portal Vitest config sets
`envDir: false` (`apps/portal/vitest.config.ts:5-12`); the commands clear the
inherited application environment and do not load a developer environment file.
Installed executables were used offline. `node --version` returned `v26.14.0`;
`pnpm --version` returned `9.15.4`.

P — cwd `apps/portal/`:

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" LANG=en_US.UTF-8 NO_COLOR=1 npm_config_offline=true npx --no-install vitest run --maxWorkers=3 src/pages/auth/r2-response-control-a11y.test.tsx src/pages/auth/r2-response-control-locale.test.ts src/pages/auth/r2-response-control-absence.test.ts; rc=$?; printf '\nPORTAL_RESPONSE_CONTROL_EXIT_CODE=%s\n' "$rc"; exit "$rc"
```

Verbatim output lines (one run; not the older evidence note's results):

```text
 ✓ src/pages/auth/r2-response-control-absence.test.ts (4 tests) 27ms
 ✓ src/pages/auth/r2-response-control-locale.test.ts (3 tests) 29ms
 ✓ src/pages/auth/r2-response-control-a11y.test.tsx (3 tests) 7373ms
 Test Files  3 passed (3)
      Tests  10 passed (10)
PORTAL_RESPONSE_CONTROL_EXIT_CODE=0
```

B — cwd `backend/`:

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" LANG=en_US.UTF-8 NO_COLOR=1 NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" NODE_OPTIONS=--max-old-space-size=8192 npm_config_offline=true npx --no-install jest --runTestsByPath src/auth/r2-response-control-http.spec.ts src/auth/adr007-preprincipal-503-log-tokens.spec.ts src/release-authority/r2-response-control-proof.spec.ts src/release-authority/adr007-preprincipal-evidence-digest-binding.spec.ts src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts --maxWorkers=3; rc=$?; printf '\nBACKEND_RESPONSE_CONTROL_EXIT_CODE=%s\n' "$rc"; exit "$rc"
```

Verbatim output lines (counts are the aggregate for these five suites):

```text
PASS src/release-authority/r2-response-control-proof.spec.ts
PASS src/release-authority/adr007-preprincipal-evidence-digest-binding.spec.ts
PASS src/auth/adr007-preprincipal-503-log-tokens.spec.ts (7.732 s)
PASS src/auth/r2-response-control-http.spec.ts (11.248 s)
PASS src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts (93.968 s)
Test Suites: 5 passed, 5 total
Tests:       108 passed, 108 total
Snapshots:   0 total
BACKEND_RESPONSE_CONTROL_EXIT_CODE=0
```

These focused unit/HTTP-fixture runs are diagnostic evidence, not the canonical
backend receipt, coverage battery, full portal suite, attended-device evidence
or a production-mode artifact proof. No source or assertion was changed, and no
new guard-removal mutation was performed in this evidence-only scope.

## Per-cell review: what is supported and what remains open

### AC-008 — jsdom semantics are not attended accessibility

Sources: cell draft `:20-38`; response-control evidence `:47-49`;
`apps/portal/src/pages/auth/r2-response-control-a11y.test.tsx:33-85`.

P freshly exercises named email/password/password-visibility/recovery/activation
controls, refusal text and focus on the sign-in screen, and MFA code-field
invalid state, assertive alert text and focus. Axe checks run before/after those
refusals in jsdom. Authentication and MFA transport are doubles (`:11-25`,
`:61-72`); this is not an end-to-end successful BFF sign-in or refresh/logout
journey.

Supported assessment: PARTIAL automated semantics/refusal evidence. The draft's
NONE describes its own earlier run, not the absence of all current tests; the
later note correctly limits its claim. Neither artifact establishes a full WCAG
2.2 AA pass. Still needed: success-state consumption bound to the actual BFF
control/screens, attended screen-reader and keyboard-only operation, measured
contrast, zoom/scaling, targets, reduced motion and applicable RTL in the
approved browser/device cohort. `FIRST_SCHOOL_PORTAL_V1.md:287-294` names
proposed desktop, low-end Android and accessibility context; no device was
exercised here. Native applicability is not decided by the portal suite.
D2/question 6 remains an owner matter; canonical value remains PENDING.

### AC-009 — synthetic locale shapes are not approved enabled fixtures

Sources: cell draft `:20-37`; response-control evidence `:51-53`;
`apps/portal/src/pages/auth/r2-response-control-locale.test.ts:13-55`;
`backend/src/auth/r2-response-control-http.spec.ts:140-159`.

P changes `navigator.language` to `en-KE`, `en-NG`, `en-ZA`, serves authored
opaque answers, and checks client success/refusal and CSRF state. B sends those
three `Accept-Language` values and checks login success keys. The portal suite
does not assert that its language getter is consumed; the backend check compares
keys, not all response values or all three operations. These are useful shape
checks, not measurements of locale-dependent rendering or an enabled-country
claim.

Supported assessment: PARTIAL synthetic-shape evidence; approved enabled-fixture
conformance remains NOT_PROVEN. The test itself calls the locales synthetic.
`FIRST_SCHOOL_PORTAL_V1.md:26`, `:287-290` leaves the school's locale/currency
as onboarding inputs, names English UI, and requires long/multi-part names and
local number/date formats. English-only UI does not approve the three locale
fixtures or discharge currency, numbers, names, addresses, phone, timezone,
script or curriculum coverage. Bind the actual approved/onboarded fixture set
and dependent consumption checks before claiming that evidence. D3/question 7
remains open to its competent owner; canonical value remains PENDING.

### AC-010 — digest rejection is not operational recovery

Sources: cell draft `:20-37`; response-control evidence `:55-57`;
`backend/src/release-authority/r2-response-control-proof.spec.ts:14-23`;
`backend/src/release-authority/adr007-preprincipal-evidence-digest-binding.spec.ts:20-68`.

B accepts the original fixture proof and refuses a changed manifest digest. The
second suite recomputes a self-consistent proof for another artifact, isolating
artifact mismatch rather than merely a broken evidence hash. This supports
artifact-binding checks. The fixture is explicitly a synthetic emitted artifact
(`backend/src/release-authority/testing/response-evidence.fixtures.ts:1-33`;
`backend/scripts/pre-principal-response-fixture.mjs:1-12`), not a Nest
production build, signed approved first-school artifact set or deployed
topology.

Supported assessment: PARTIAL binding evidence; NONE of this run supplies the
required migration/mixed-version/recovery rehearsal. Actual old/new version
coexistence, rollback or forward recovery, backup/restore, feature-disable and
key-loss/recovery rehearsals remain NOT_PROVEN here. Recovering by accepting an
old fixture again is not a rollback or restore drill. Canonical value remains
PENDING; no applicability decision follows from a green checker.

### AC-011 — bounded log tokens are not operational signals with ownership

Sources: cell draft `:20-40`; response-control evidence `:59`;
`backend/src/auth/adr007-preprincipal-503-log-tokens.spec.ts:20-75`;
`backend/src/auth/r2-response-control-http.spec.ts:218-231`.

B captures Nest Logger/console output for enumerated dependency-failure
fixtures, requires exactly the expected bounded cause-token line, and rejects
the listed secret/identity canaries in the captured output. The HTTP suite also
checks one bounded `identity_provider_unavailable` warning for a provider-denial
fixture. This is evidence of the exercised server logging boundary, not a
production sink inspection or proof of redaction for arbitrary identifiers or
every success path.

Supported assessment: PARTIAL, as the draft already states.
User-outcome/failure, latency, traffic, saturation, queue/reconciliation-age and
authorization-denial signals, approved low-cardinality dimensions, owners,
thresholds, dashboards, alerts and executable runbooks are not proved by these
log assertions. Bind operational evidence to the actual topology/artifact and
demonstrate the response and recovery path. Canonical value remains PENDING.

### AC-012 — hostile proof fixtures/checker mutations are not exact-build proof

Sources: cell draft `:20-46`; response-control evidence `:61-73`;
`backend/src/release-authority/r2-response-control-proof.spec.ts:25-50`;
`backend/src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts:183-235`.

B deletes each of four required observations and recomputes its evidence digest
and bindings; the checker rejects each otherwise rebound proof. Receipt tests
exercise missing/stale/wrong-kind/other-artifact/missing-binding refusals and a
synthetic emitted `userId` leak that produces no evidence and refuses enablement
without changing the mocked fence/audit. These tests execute actual
checker/store logic, but the database and artifact are fixtures, not production
infrastructure.

The historical M1/M2/M3 runs in the later note are explicitly historical here.
M1 reverted both focus implementations together; M2 inserted an offline storage
write; M3 made the evidence checker accept a contract. They do not prove every
controlling check independently, and none was repeated in this job. Fresh
missing observation cases are negative fixtures, not a newly observed failing
run with a production guard removed. No fresh mutation-pass claim is made.

Supported assessment: PARTIAL checker/producer-negative evidence only. Each
controlling production check still needs source-bound RED/restored-GREEN
mutation proof, and the production-mode build/exact tested artifact set needs
immutable content-addressing and independent review. Hashes of drafts and
synthetic emitted stand-ins cannot satisfy that requirement. Canonical value
remains PENDING.

### AC-013 — per-operation proof bindings are not applicability decisions

Sources: cell draft `:20-39`; response-control evidence `:65`;
`backend/src/release-authority/r2-response-control-proof.spec.ts:54-66`;
`docs/product/PRODUCT_SPEC.md:745-762`, `:808`.

B accepts the fixture's complete bindings and refuses it after removing each
operation's control-specific acceptance binding. This establishes the checker's
requirement for operation-specific evidence. It does not exercise or settle a
criterion-by-profile register matrix, validate a competent N/A receipt or supply
an owner's applicability decision. An applicability entry is a governed
contract; a passing test may check its structure but cannot issue the approval.

A fresh Python `csv.DictReader` parse through the file tool found exactly one
control row, `profile_id=PILOT_TEMPLATE_UNAPPROVED`, with all six reviewed
columns PENDING. Its output included `REGISTER_CONTROL_ROWS=1`,
`REGISTER_DISPOSITION=PENDING_INDEPENDENT_SEMANTIC_REVIEW`, each
`BP_GLOBAL_AC_008=PENDING` through `BP_GLOBAL_AC_013=PENDING`, and
`REGISTER_PARSE_EXIT_CODE=0`. The raw register line is
`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv:793`.

Supported assessment: PARTIAL checker evidence, NONE of this run settles
applicability. The six cells remain PENDING. BP-RECON-001 requirement/AC
semantic review, concrete admission-contract tuples, exact-artifact
response/key/mutation proof and the competent per-profile receipt remain outside
this bounded review; questions 10/19 are not answered here. No blanket
inheritance from the parent control, missing screen or English UI can replace
the explicit entries.

## Additional required checks and limits

For the four foreground checks below, the exact wrapper was
`env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" LANG=en_US.UTF-8 NO_COLOR=1 node scripts/check-<name>.mjs; rc=$?; printf "\n<NAME>_EXIT_CODE=%s\n" "$rc"; exit "$rc"`,
with the script and uppercase marker substituted as listed. All ran from the
repository root without update/baseline flags.

| Command                                           | Verbatim result line                                                                                                                                                                                           | Verbatim exit marker                   |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `node scripts/check-spec-traceability.mjs`        | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified` (also `PASS`)                                                                    | `SPEC_TRACEABILITY_EXIT_CODE=0`        |
| `node scripts/check-tenancy-invariants.mjs`       | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` | `TENANCY_INVARIANTS_EXIT_CODE=0`       |
| `node scripts/check-openapi-breaking.mjs`         | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          | `OPENAPI_BREAKING_EXIT_CODE=0`         |
| `node scripts/check-openapi-response-schemas.mjs` | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                | `OPENAPI_RESPONSE_SCHEMAS_EXIT_CODE=0` |

Tenancy findings and schema omissions are retained baseline debt, not zero
findings; no baseline or exception was changed. These checks do not settle the
reviewed requirements. The source-bound OpenAPI freshness run is recorded below.

Freshness command (repository root, background; requested terminal timeout 900
seconds, awaited through actual completion):

```sh
env -i PATH="$PATH" HOME="$HOME" TMPDIR="$TMPDIR" LANG=en_US.UTF-8 NO_COLOR=1 NODE_OPTIONS=--max-old-space-size=12288 NODE_PATH="$PWD/backend/node_modules:$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" node scripts/check-openapi-freshness.mjs; rc=$?; printf '\nOPENAPI_FRESHNESS_EXIT_CODE=%s\n' "$rc"; exit "$rc"
```

Freshness result, verbatim (process exit code 0):

```text
PASS: backend/openapi.json exactly matches a fresh deterministic export
OPENAPI_FRESHNESS_EXIT_CODE=0
```

The freshness check builds into an isolated temporary directory and compares the
generated API schema. This establishes freshness for this source, not an
approved release artifact identity, response/recovery rehearsal or closure of
AC-010/012.

Local record validation: a `python3 -c` assertion script parsed the register,
checked the six review headings and per-cell independence statements, checked
the retained test totals, and required an empty source diff for `docs/product`,
`backend`, `apps` and `scripts` against the reviewed source. Its verbatim output
included:

```text
REVIEW_SCOPE_VERIFIED: roadmap item 11 R-C2; line 793 AC-008..013 only; six canonical cells remain PENDING; no product/backend/portal/scripts diff.
REVIEW_PROVENANCE_VERIFIED: all six cell assessments explicitly say independence NOT ESTABLISHED.
REVIEW_BOUNDARIES_VERIFIED: six AC sections; diagnostic test results are not applicability, attended-device, recovery, production-signal or exact-build approval.
REVIEW_VALIDATION_EXIT_CODE=0
```

The assertion script validates this record's scope and explicit qualifications;
it does not prove the missing operational or independent-review evidence.

An additional assertion recomputed the six draft hashes with `shasum -a 256`,
checked their presence in this record, and checked the source `HEAD`. It
returned:

```text
REVIEW_INPUT_BINDING_VERIFIED: six draft SHA-256 values match the evidence record at source 5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1.
REVIEW_INPUT_BINDING_EXIT_CODE=0
```

Formatting: from `backend/`, offline `npx --no-install prettier --write` and
`--check` on this one evidence file returned
`All matched files use Prettier code style!` and
`REVIEW_FORMAT_CHECK_EXIT_CODE=0`. `git diff --check` returned
`REVIEW_DIFF_CHECK_EXIT_CODE=0`.

## Remaining competent actions

1. Supply and verify the drafting job/session provenance for all six cells
   before treating this as an independent-review gate. No different-engine
   assertion is inferred from the common commit author.
2. Engineering supplies attended accessibility, approved locale-fixture
   coverage, actual-topology recovery/disable rehearsal, production signal
   ownership and runbooks, and exact-build/per-check mutation evidence as scoped
   above.
3. Competent owner/governed review resolves applicability, D2/D3 and dependent
   receipt/admission questions. Agents do not sign, settle cells or promote this
   evidence into approval.

This record moves only roadmap item 11's R-C2 line-793 AC-008–013 review
evidence. All six canonical cells remain PENDING; evidence is PARTIAL or
NOT_PROVEN in the specific dimensions above. No other row, requirement status,
preflight gate, profile or owner decision is moved.
