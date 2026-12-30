OUT-OF-LANE: backend/openapi.json, backend/operation-catalogue.json, packages/shared/**, packages/dart-sdk/**, release catalogue/profile/pins, docs/security/inventories/crypto-inventory.json — generation and admission owners must complete/review these after the runtime contracts exist. No such file was changed.

# Sign-up integration — PARTIAL

This is an exercised atomic adapter, joined persistence/simulator proof, refusal presentation and test-registration change. It is not a mounted practice sign-up runtime. The requested structured report is signup-integration-20261222.json in this directory; its containing commit is supplied by the final git log, not fabricated inside a self-referential report.

## Requirements and existing patterns

- The job's 2026-12-22 trial-first direction is the practice acceptance input. BLUEPRINT.md:881-918 and features/feature-36-tenancy-lifecycle.md:84-89 retain the independent authority, approved-version and no-client-activation boundaries. No release requirement or invariant was changed.
- The existing verified-practice provider selection is backend/src/release-authority/release-authority-control.providers.ts:69-77. It consults releaseControlRuntimeRefusal; an arbitrary enable flag is not that pattern.
- backend/src/auth/self-signup/signup-practice.helper.ts:5-9 still refuses release-restricted environments. Production-mode practice is not silently renamed development. AppModule and portal public-route redirects remain unchanged.
- backend/src/school-signup/school-signup.ports.ts:33-34,72-85 requires the trial effect on the founder store's same transaction. backend/src/tenancy-lifecycle/trial-lifecycle.service.ts:37-84 opens its own transaction by default. The new school-signup-trial.helper.ts adapts the existing lifecycle to the supplied transaction connection, independently checks the verified subject and mailbox, and returns only a persisted window.
- The school-named-approver decision is applied as presentation only: a closed SCHOOL_APPROVER_REQUIRED HTTP 403 produces an invite-and-name-another-person prompt on the signup page and billing/export banner. No actor receives an approval grant, no self-approval is installed, and ordinary steps gain no new approval requirement. The server-side approver binding is still owed.

## Executed evidence

New joined proof:

    node --test --test-concurrency=1 deploy/selfhost/practice/signup-integration/journey.test.mjs

Verbatim final output lines:

    SIGNUP_JOIN_CHAIN migrations=743 failures=0
    SIGNUP_JOIN_ROLLBACK school=unchanged tenant=unchanged trial=unchanged grant=unchanged founder=unbound
    SIGNUP_JOIN_PASS confirmed=2 schools=2 trial_days=30 expiry=read_only unverified=refused payment=reopened duplicate=replayed second_trial=refused foreign_scope=refused other_founder=unchanged
    ℹ pass 2
    ℹ fail 0

The test uses actual person, school, lifecycle, pricing and SQL implementations, a Prisma-shaped PGlite transport, and the delivered email and Stripe simulators over loopback. Identity-provider, independent grant, approved-offer and payment-verification authorities are explicitly test doubles. The payment double reads back simulated provider state; it is not a real payment adapter, signature-conformance claim, BFF session proof or served runtime. The faulted final trial readback proves school, tenant, grant, trial and profile binding roll back together.

The restored school-signup module run (identical base/current spec plus repository-contract selector) returned:

    Tests:       42 passed, 42 total
    Statements   : 100% ( 89/89 )
    Branches     : 100% ( 49/49 )
    Functions    : 100% ( 15/15 )
    Lines        : 100% ( 88/88 )

The final base run used the installed Jest binary directly and returned 34 tests and 67/67 statements. The executable coverage comparison returned:

    SIGNUP_COVERAGE base=100.00%(67/67) current=100.00%(89/89)
    SIGNUP_CHANGED_COVERAGE statements=22 functions=5 uncovered_statements=0 uncovered_functions=0

This is bounded module coverage, not the canonical whole-backend 99/99/99/81 receipt. The earlier archive-pnpm comparison was discarded after it attempted to install a different ignored dependency tree; the frozen root install was restored and the direct-binary base comparison rerun. The final version check returned INSTALLED_PRISMA_CLIENT=7.10.0.

Other executed result lines, with commands and last lines in the JSON report:

    Tests:       231 passed, 231 total
          Tests  80 passed (80)
    ℹ pass 50
    ℹ pass 68
    ℹ pass 379
    ℹ pass 27
    PASS all changed backend ESLint
    PASS all changed portal ESLint
    PASS scoped backend TypeScript (all changed source and tests; non-incremental)
    PASS scoped portal TypeScript (all changed source and tests; non-incremental)
    PASS: 7086 backend jest specs read only inside backend/ (INV-VERIFY-097)

The passing joined-parts tests were run first, before implementation. The new tests are registered in the existing [21], [28], [60] and [71] sections, without a new gate number, baseline or threshold change; marketing test:contracts includes its pricing spec. Every new node_test_floor call has its immediate status check. The full gate script, whole backend suite, Docker and any hosted system were not run.

## Non-green checks and remaining work

The command proving untouched runtime ownership returned:

    NOT_DONE runtime module registration, portal route mounting and original registration-only runtime restriction remain unchanged from launch base

This means the main requested served practice path is NOT complete. Browser pre-school HttpOnly custody and CSRF bootstrap, durable resume/controller binding, school-session/MFA handoff, module registration, authoritative pricing/offer conversion, global subscription/snapshot integration, standing route and actual approver binding remain. The test-only authorities cannot be installed as their substitutes. No real founder issuer was invented; a missing grantor probe returned:

    REFUSING founder grant: SCHOOL_SIGNUP_GRANT_AUTHORITY_REQUIRED

The payment default still refuses. A completed retained export/download is not delivered here. Detailed port and owner-generation follow-ups are in the JSON report.

The standalone workflow guard exited 1, including:

    FAIL: scripts/stdin-read-encoding.test.mjs (exit 1, 4/5, floor 5)
    FAIL: scripts/security-inventories.test.mjs (exit 1, 20/21, floor 21)

The stdin test was rerun against a source-only archive of launch commit 38c3cbcddb and reported the same two scripts/lib/node-test-count.mjs:81,86 encoded stdin reads. Those files and the inventory are unchanged in this diff. The inventory CLI reports the same stale crypto file on base and current, and fresh inventory comparison returned:

    SIGNUP_INVENTORY_UNCHANGED crypto=true egress=true

No inventory was edited. These are inherited reds, not passes. The standalone scripts/masterpiece/run-round.test.mjs run exceeded the foreground tool limit:

    [Command timed out after 600s]

That suite remains unverified; it is not classified inherited merely because its source is unchanged. No all-green CI or convergence claim is made.

## Mutation proofs

The source predicates were changed locally, their focused tests failed, and all predicates were restored before the final passing runs. The JSON report retains exact selectors/result lines. Proofs cover pre-effect practice refusal, independent subject and mailbox checks separately, persisted account readback, the closed approver refusal allowlist, late-error custody fencing and the refused-step prompt. Filtered skipped counts are test-name deselection only; no source skip/only, assertion removal or suppression was added. The delivered simulator and two-school mutation runners also executed:

    MUTATIONS killed 39/39; working-tree sources unchanged
    MUTATIONS_DETECTED=28 disk_source_unchanged=true

## LESSONS

Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof
--- | --- | --- | --- | ---
Root tsx loader rejected Nest parameter decorators | Explicit backend tsconfig through existing ts-node | New joined proof's loader bootstrap | Import real decorated modules before a success marker | Initial TransformError; final two-test joined proof passes
Transaction policy fake re-entered root PGlite connection and timed out | Pin immutable pricing before entering the transaction | Policy fake used root prices.quote while its connection was held | Same-connection adapter SQL assertions and durable rollback fault | Initial 180000ms timeout; final SIGNUP_JOIN_ROLLBACK
Archive pnpm attempted dependency installation | Discard comparison, frozen root install, direct installed Jest binary | Archive lacked the workspace lock/config | Direct-binary base recipe and installed-version check | ERR_PNPM_IGNORED_BUILDS; final Prisma 7.10.0 and coverage comparison
Mutation reached malformed fake SQL result | Default fake to an empty row array | Unqueued jest.fn returned undefined | Isolated subject/mailbox negative fixtures with exact refusal | Missing predicates now reach TRIAL_SCOPE_UNAVAILABLE; restored module has 42 passing tests
Broad consumer checks found unrelated inherited reds | Preserve assertions and prove launch-base failure | Existing stdin fast-path calls and stale crypto inventory | Source equality plus base replay and inventory equality | Same two stdin lines on base; inventories unchanged modulo lines
Long consumer suite exceeded foreground limit | Report unverified, not pass | Tool returned exit 124 after 600 seconds | Last-line and exit-status report | Exact timeout line above
Scratch archive probe used an unsupported tarfile keyword | Validate normal-file members and resolved destinations before extraction | Installed extractall signature did not accept filter | Refuse links/special files/path escapes before extraction | Initial TypeError; rerun archived 26019 source files and reproduced the intended base failure
Patch hunk matched an ambiguous closing brace | Re-read and use full function/statement context | A bare closing brace is not a unique V4A anchor | Tool refuses ambiguous hunks without modifying files | Failed patches modified no files; targeted retry and final lint/type/tests passed

No new package, policy value, production approval or signing operation is part of this change.
