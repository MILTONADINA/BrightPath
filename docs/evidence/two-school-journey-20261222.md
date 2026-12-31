OUT-OF-LANE: scripts/ci-local-gates.sh — integration owner should register deploy/selfhost/practice/two-school/journey.test.mjs (31 tests) and its mutation-proof.mjs command; this lane cannot edit the gate.

# Two-school practice journey — 2026-12-22

## Delivery boundary and references

Bounded driver/unit-test delivery, not served-stack evidence, G25 capacity closure,
release admission, production readiness or a provider-signature conformance claim.
The task explicitly reserves stack execution for a later job and forbids Docker.
The driver requires an injected real binding; the only supplied binding is clearly
named `stack.fake.mjs` and used by unit tests. It is never installed into backend.

Ground truth command: `git status --short && git branch --show-current && git rev-parse HEAD`.
Evidence lines: `feature/two-school-journey-20261222` and
`a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83` (initial status clean).

Read the supplied self-signup trace, especially G25/G28 at lines 197/200,
transaction boundary at 105, and J09/driver requirements at 214/219-238. Its old
payment-before-opening/no-trial direction is superseded for this build by the
job's 2026-12-22 trial-first orders, not edited or treated as release authority.
`BLUEPRINT.md:881-918` remains controlled candidate input; explicit founder,
idempotency and backend/session boundaries are preserved, never an invitation
self-grant shortcut. `features/feature-36-tenancy-lifecycle.md:77-89` identifies
isolation, conclusive payment, versioned offer and BP-SAAS-TRIAL-001 semantics.
No new business invariant or endpoint is introduced by this test driver.

Existing pattern: `deploy/selfhost/practice/from-zero.mjs:2-10` injects ordered
orchestration steps; `first-school-smoke.mjs:44-52` requires independent write
readback and refuses to count an unattempted operation as success. This driver
follows those boundaries without changing the existing operator-led rehearsal.
`docs/evidence/practice-publication-driver-20261215.md:17-25,44-54` distinguishes
transport doubles from served observations; that distinction is retained here.

## Built per numbered point

1. `deploy/selfhost/practice/two-school/journey.mjs:15` opens two independently
   registered/email-confirmed founders concurrently from an attested empty school
   database. Returned sessions, tenants and schools must differ. At line 71,
   each runs class -> learner -> attendance through the injected canonical port;
   every acknowledged write gets an independent readback and scope checks.
   At line 88, both sessions probe foreign direct attendance reads and patches,
   foreign-selector lists and exports, plus unchanged foreign owner readback.
   Lists/exports must contain the complete own workload only. This is not proof
   that actual NestJS/DB predicates pass; the later binding must exercise them.

2. `journey.mjs:33,111,120,148,170` covers approved-version trial start, exact
   thirty-day end and one millisecond before it, snapshot/guard agreement and
   cache bound, read-only write refusal and retained export, failed payment,
   successful server-settled reopening and writable readback, exact duplicate
   callback replay, early payment starting at trial end, second-trial refusals
   by school and verified owner, paid lapse, fourteen-day grace and its exact
   boundary, retained records, then repayment and reopening. The driver moves
   only the injected stack test clock, never the host clock. Trial/grace numbers
   are assertions against the supplied orders, not pricing/lifecycle constants
   installed in application code. Returned quote/region/trial versions remain
   mandatory; no tariff or tax rate is invented in the driver.

3. `journey.mjs:120` requests a real quote and checkout attempt, asks the injected
   M-Pesa or Stripe simulator for an event, then submits that exact event to the
   callback/settlement port with no founder session or direct activation call.
   It reads back the verified payment count and paid period, and replays the
   identical event. `journey.test.mjs:30` asserts exact cross-port fields,
   independent sessions, class/learner/attendance dependencies, unique payment
   intents, provider/outcome ordering and duplicate event identity. The fake is
   not the neighbouring official-document simulator and proves no signatures.

Evidence command for points 1-3:
`node --test --test-concurrency=1 deploy/selfhost/practice/two-school/journey.test.mjs`
Verbatim output:
`✔ complete journey uses isolated founders, both simulators, exact handoffs and only stack time (4.354167ms)`
`ℹ tests 31`
`ℹ pass 31`
`ℹ fail 0`
Last line: `ℹ duration_ms 178.884292`.

## Files

- `deploy/selfhost/practice/two-school/journey.mjs` — test orchestration and assertions.
- `deploy/selfhost/practice/two-school/journey.test.mjs` — complete handoff proof,
  negative observations, missing-input and transport-stop cases.
- `deploy/selfhost/practice/two-school/stack.fake.mjs` — unit-only in-memory double.
- `deploy/selfhost/practice/two-school/mutation-proof.mjs` — serial spawned mutation
  proofs with per-test failure identity and disk-source preservation check.
- `deploy/selfhost/practice/two-school/README.md` — full port/result contracts,
  binding obligations, failure/retry scope and honest deferred evidence.
- This evidence file.

## Break-and-restore proofs

Command: `node deploy/selfhost/practice/two-school/mutation-proof.mjs`.
It bypasses one named assertion family only in a test-loader in-memory copy,
executes the same regression file in a child, requires exit 1 and the matching
negative test's `not ok` line, then verifies the on-disk driver is unchanged.
No production bypass is added. The ordinary passing run above was executed
against the restored, normal driver after the first complete mutation battery;
subsequent runner-only regex cleanup did not change driver or tests.

Verbatim representative EXPECTED failing lines:

    EXPECTED_FAIL guard=TRIAL_THIRTY_DAYS not ok 5 - rejects broken observation: TRIAL_THIRTY_DAYS
    EXPECTED_FAIL guard=CROSS_SCOPE_REFUSAL not ok 12 - rejects broken observation: CROSS_SCOPE_REFUSAL
    EXPECTED_FAIL guard=EARLY_PAYMENT_START not ok 17 - rejects broken observation: EARLY_PAYMENT_START
    EXPECTED_FAIL guard=READ_ONLY_WRITE_REFUSAL not ok 19 - rejects broken observation: READ_ONLY_WRITE_REFUSAL
    EXPECTED_FAIL guard=DUPLICATE_CALLBACK_CHANGED_STATE not ok 23 - rejects broken observation: DUPLICATE_CALLBACK_CHANGED_STATE
    EXPECTED_FAIL guard=FAILED_PAYMENT_CHANGED_ACCESS not ok 24 - rejects broken observation: FAILED_PAYMENT_CHANGED_ACCESS
    EXPECTED_FAIL guard=FOURTEEN_DAY_GRACE not ok 26 - rejects broken observation: FOURTEEN_DAY_GRACE
    EXPECTED_FAIL guard=RETURNED_WRITE_READBACK not ok 29 - rejects broken observation: RETURNED_WRITE_READBACK
    MUTATIONS_DETECTED=28 disk_source_unchanged=true

Other mutation families cover empty/practice target, clock readback, server trial
start/version, guard/snapshot agreement, cache, independent write readback,
record tenant/school scope, collection disclosure, repeated trial, quote version,
country/provider, state, export retention, callback outcome, verified payment
count, reopened writes, lapsed writes and lapsed exports. These are proofs of the
driver's detection, not removal/mutation of a backend security boundary.

## Other checks, actual results and last lines

- `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
  → `Lockfile is up to date, resolution step is skipped`; last line
  `Done in 1m 51.9s`. No package added.
- `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`
  → `OK level=1 swap_rate=0p/s available=66.2GB swap_used=0.0GB`.
- `nice -n 10 pnpm exec eslint deploy/selfhost/practice/two-school --max-warnings=0 && printf 'TWO_SCHOOL_ESLINT_PASS\n'`
  → last line `TWO_SCHOOL_ESLINT_PASS` after the regex fix below.
- `node --check deploy/selfhost/practice/two-school/journey.mjs && node --check deploy/selfhost/practice/two-school/journey.test.mjs && node --check deploy/selfhost/practice/two-school/stack.fake.mjs && node --check deploy/selfhost/practice/two-school/mutation-proof.mjs && printf 'TWO_SCHOOL_SYNTAX_PASS files=4\n'`
  → `TWO_SCHOOL_SYNTAX_PASS files=4`.
- Final runner-only syntax and mutation retry:
  `node deploy/selfhost/practice/two-school/mutation-proof.mjs && node --check deploy/selfhost/practice/two-school/mutation-proof.mjs && printf 'TWO_SCHOOL_MUTATION_SCRIPT_SYNTAX_PASS\n'`
  → `MUTATIONS_DETECTED=28 disk_source_unchanged=true`; last line
  `TWO_SCHOOL_MUTATION_SCRIPT_SYNTAX_PASS`.
- `nice -n 10 node scripts/check-backend-jest-mount-scope.mjs`
  → last line `PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `nice -n 10 node --test scripts/script-tests-registered.test.mjs`
  → `ℹ tests 15`, `ℹ pass 15`, `ℹ fail 0`; last line `ℹ duration_ms 272.520083`.
  This guard covers scripts/ and Flutter tool registrations, not registration of
  this new practice-directory test. Gate wiring is the explicit owner follow-up.
- `git diff --check && git status --short && git diff --name-only a8ab815ae7a6b6dc0c274578aa8a787c3f54ba83 && printf 'TWO_SCHOOL_DIFF_CHECK_PASS\n'`
  → last line `TWO_SCHOOL_DIFF_CHECK_PASS` (pre-staging; final staged check is also required).

No backend module was touched: backend coverage, endpoint regeneration, migrations,
module registration, Docker and whole-project checks are not applicable to this
bounded driver build. No backend convergence or release gate pass is asserted.

## LESSONS

| Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof |
| --- | --- | --- | --- | --- |
| First development run had six incorrectly targeted negative fixtures | Replaced snapshot/readback ordinal selectors with semantic checkpoints/value predicates | `journey.test.mjs:81` originally guessed global call counts; `journey.mjs:33` now labels observations for the adapter, not the HTTP DTO | Negative tests require the exact expected assertion family, not any rejection; mutation runner requires that same test's failure identity | First `node --test --test-concurrency=1 deploy/selfhost/practice/two-school/journey.test.mjs`: `ℹ fail 6`; restored run: `ℹ pass 31`, `ℹ fail 0`; mutation battery: `MUTATIONS_DETECTED=28 disk_source_unchanged=true` |
| Initial mutation regex used visually ambiguous consecutive spaces | Replaced spaces with an explicit quantifier, without a suppression | `mutation-proof.mjs:10`, caught by the root recommended ESLint configuration | Existing `no-regex-spaces` lint check; runner re-execution preserves all detected mutation families | First lint: `  10:36  error  Spaces are hard to count. Use {2}  no-regex-spaces`; corrected lint: `TWO_SCHOOL_ESLINT_PASS`; corrected runner: `MUTATIONS_DETECTED=28 disk_source_unchanged=true` |

## Ports and remaining work

The full closed contract is in `deploy/selfhost/practice/two-school/README.md`.
Integration must supply backend-mediated registration and received practice mail,
verified-founder trial opening, independently observed guard/snapshot/cache data,
real academic fixture preparation/writes/readbacks/list/export, real eligibility
requests for both trial scopes, immutable pricing/checkout, the actual provider
simulators/callback verification and a stack-wide frozen test clock. Adapter
normalization must retain meaningful fields and cannot turn refusals into success.

Not built/run here, by the bounded split: real stack binding/HTTP+database proof,
actual provider signatures/retries/failure conformance, catalogued practice
admission, school-policy publication, MFA wiring, sustained throughput/resource
or abuse/cost measurements, durable restart/resume ledger and production runtime.
Neighbouring builders own implementation; integration wires the ports and later
executes from its own fresh isolated database. G25 capacity remains UNKNOWN.
Actual price arithmetic/currency/tax/expiry proof belongs to billing, not the
unit double's intentionally illustrative quote.

`catalogue_entries_needed`: none introduced by this driver. The owner must map
actual registration, confirmation, founder opening/trial, quote/checkout,
provider settlement, eligibility, academic read/write/export and any test-clock
operations to the neighbouring builders' real candidate operation ids. The
semantic port names here do not confer catalogue membership or release enablement.
`module_registration_needed`: none; pure test orchestration.
`migrations`: none.

## Machine-readable bounded handoff

The final commit id is supplied by `git log -1` in the worker's final response;
this document cannot embed the id of its own containing commit.

```json
{
  "verdict": "DONE",
  "commits": [],
  "built": [
    {"point": 1, "tests": "31 focused tests; two independent founders, linked class/learner/attendance work and bidirectional direct-read/write/list/export probes through injected ports"},
    {"point": 2, "tests": "trial/day-30/read-only/failed-successful-duplicate-early-payment/second-trial/paid-lapse-return assertions; 28 detected assertion mutations"},
    {"point": 3, "tests": "exact registration/confirmation/opening/workload/checkout/simulator/callback transport-double handoffs; no served provider result asserted"}
  ],
  "not_built": [
    {"point": "served stack execution and real binding", "why": "Explicitly reserved for the later integration job; this job forbids Docker and neighbouring builders provide the implementations"},
    {"point": "G25 capacity/abuse/resource closure and durable resumable rehearsal", "why": "No serving stack/load evidence is authorized here; parallel two-founder orchestration is not a throughput or recovery claim"}
  ],
  "ports": ["stack.call(operation,{session,body})", "stack.simulators[provider].deliver({attempt,outcome})"],
  "catalogue_entries_needed": ["No new driver operation; map each semantic port to the neighbouring builders' actual candidate ids without editing release authority in this lane"],
  "module_registration_needed": [],
  "migrations": [],
  "follow_ups": ["Register the focused test (31) and mutation command in the owner-controlled gate", "Bind all ports to the practice stack and run from a fresh isolated empty database", "Record real provider/HTTP/persistence/readback and measured G25 evidence separately"]
}
```
