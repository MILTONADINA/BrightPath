# Push channel admission — bounded implementation evidence

Base: `46fdff2b7f5ea2b74ba239ba680406f5c2e35ba7`.
Scope: feature 09 FR-022, explicitly NOT_PROVEN; no whole-row or release credit.
This is local implementation evidence, not a canonical backend receipt or live-provider approval.

## Boundary and authority

`NotificationPushService.sendPushNotification` now treats Firebase credentials
as transport configuration only. Missing credentials return
`PUSH_NOT_CONFIGURED` without throwing. A configured transport needs the
`NotificationPushAdmission` composition before any device-token read:

1. Existing `CommunicationProviderAdmissionService`: exact MESSAGING:PUSH
   decision for the tenant, leaf school, Firebase project account and LIVE
   environment. It reuses the existing sanitized denial audit writer.
2. Existing `COMM_CAPABILITY_GRANTS` / `requireCommCapability`:
   `communication.message.send`, channel `push`, exact tenant/school and actor.
   Internal producers use `system:notifications`, not a permission bypass.
3. Existing `ProviderDecisionsService.assertAdmitted`: the independent
   `communication.push.dispatch` operation, `firebase`, `fcm-v1`, live account,
   tenant-school country, and `route.send` or `system_notification.send` purpose.
   This retains the SMS mechanism's live release-authority refusal; it does not
   activate a provider or manufacture release authority.

The composition is not another decision store or enablement flag. The production
module retains the existing deny-all communication grant source. Missing school
scope refuses: an arbitrary `notification.data` field is never school authority.
The optional school field is internal, not a changed public DTO. Existing
producers without authoritative school context remain refused, including system
notifications. No public route, DTO, generated contract, release-catalogue entry,
migration, normative invariant or grant policy was changed.

Expected refusals return `PUSH_NOT_ADMITTED`; the central delivery service turns
both refusal outcomes into failed delivery attempts, not false `sent` records.
The denial warning is the fixed `push.admission.denied` string, without recipient,
device token, device id or payload. Provider transport errors retain their
existing rejection behavior. No SMS/email fallback is added.

## Caller census and channel differences

Run `node docs/evidence/b80-push-admission/source-review.mjs`.
Its source census and the Jest census both find the sole direct production
caller at `backend/src/notifications/notification-delivery.service.ts:135`.
All facade, bulk, grade-release, grade/fee/absence triggers, template tests,
extended messaging, message notifications and subscription-dunning producers
reach that boundary. The script prints every `.sendNotification(...)` producer
with its exact source location. `NotificationService` uses the push service
otherwise only for lifecycle/device-token delegation, not another send path.

Email is structurally different: `EmailSenderService` already requires the
reserved effect boundary for external delivery and refuses unscoped production
sends. In-app is a persisted notification row, not a credential-enabled external
transport. The denial/no-fallback test also asserts that this in-app row is
persisted independently while the push delivery is failed. Neither channel was
silently admitted by this change; FR-022 remains NOT_PROVEN.

## Executed verification

Installation first: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`.
Result: `Already up to date`; Prisma generation completed through postinstall.
Every heavy validation below was preceded by the worker memory guard and run
with `nice -n 10`; Jest used `--maxWorkers=3` throughout.

From `backend/`, twice on the final source:

    npx jest src/notifications src/communication --coverage=false --maxWorkers=3
    Test Suites: 234 passed, 234 total
    Tests:       2812 passed, 2812 total

Focused restored admission tests:

    npx jest src/notifications/push-channel-admission.NOT_PROVEN.spec.ts --coverage=false --maxWorkers=3 --verbose
    Tests:       20 passed, 20 total

Type checking:

    NODE_OPTIONS=--max-old-space-size=16384 npx tsc --noEmit --incremental false -p tsconfig.json
    TYPECHECK PASS (incremental false)

ESLint ran from `backend/` on every changed backend TypeScript file, with
`--max-warnings=0`:

    ESLINT PASS (all changed backend files)

Other executed checks:

    node scripts/generate-operation-catalogue.mjs --check
    sha256:026a541aa6ca2669c9dd374a7313154599340f900a1cca109de929b0c233a98b count=3324 unclassified=67 check

    node scripts/check-backend-jest-mount-scope.mjs
    PASS: 6997 backend jest specs read only inside backend/ (INV-VERIFY-097)

    node --test scripts/script-tests-registered.test.mjs
    ℹ pass 10
    ℹ fail 0

    node scripts/check-tenancy-invariants.mjs --selftest
    selftest OK: 38 probe and ratchet cases hold

    node scripts/check-tenancy-invariants.mjs
    tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9270 tenant-scoped calls scanned

    node scripts/security-inventories.mjs --check
    security inventories: current

No whole-backend suite, deployment, shared database reset or hosted-provider
operation was run. No endpoint/DTO changed, so contract regeneration was not
required.

## Coverage comparison

The identical selector on base and final source included both `*.spec.ts` and
`*.repo-contract.test.ts` files. Both commands ran from `backend/`, with a fresh
coverage directory outside the checkout:

    NODE_PATH=../node_modules/.pnpm/tslib@2.8.1/node_modules npx jest src/notifications src/communication --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --coverage --coverageDirectory="$D" --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='notifications/**/*.ts' --collectCoverageFrom='communication/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.repo-contract.test.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

The empty command-line threshold is the explicitly requested diagnostic module
coverage mode, not an edited Jest configuration or a whole-backend gate claim.

Base text summary:

    Statements   : 97.9% ( 8208/8384 )
    Branches     : 85.88% ( 4869/5669 )
    Functions    : 97.84% ( 1316/1345 )
    Lines        : 98.63% ( 7538/7642 )
    Test Suites: 234 passed, 234 total
    Tests:       2796 passed, 2796 total

Final text summary:

    Statements   : 97.91% ( 8246/8422 )
    Branches     : 85.9% ( 4899/5703 )
    Functions    : 97.84% ( 1318/1347 )
    Lines        : 98.64% ( 7571/7675 )
    Test Suites: 235 passed, 235 total
    Tests:       2816 passed, 2816 total

Computed from the actual `coverage-final.json` statement counters:

    BASE notifications statements: 97.86096% (915/935)
    FINAL notifications statements: 97.94450% (953/973)
    BASE communication statements: 97.90576% (7293/7449)
    FINAL communication statements: 97.90576% (7293/7449)
    UNCOVERED CHANGED STATEMENTS: []
    UNCOVERED CHANGED FUNCTIONS: []

Files inspected: push service, delivery service, module and new admission helper.
The base report was collected before editing this checkout, then moved into the
worker scratch directory. Paths on this worker:

- `/Users/milton/.hermes/cache/scratch/push-base-coverage.ovHMWh/coverage-final.json`
- `/Users/milton/.hermes/cache/scratch/push-final-coverage.7CN593/coverage-final.json`

## Mutation and persistence proof

The actual pre-token push refusal block was temporarily removed. Running the
focused credentials-without-admission test failed behaviorally:

    Expected: "PUSH_NOT_ADMITTED"
    Received: undefined
    Tests:       1 failed, 18 skipped, 19 total

Separately removing the exact school/channel refusal, communication capability
call and provider-release call each produced the same behavioral failure in
its dedicated negative test. Every mutation was restored. The focused restored
suite subsequently ran all 20 cases successfully. Tests were not deleted,
skipped or weakened; name-filtered mutation runs select their intended case.

The focused suite also asserts the exact grant request, provider operation,
account, environment and purpose arriving at the downstream authorities, plus
the exact minimum-content payload reaching the fake Firebase transport.

Run `node docs/evidence/b80-push-admission/persistence-probe.mjs` for the
in-process database receipt. It replays the complete committed migration chain,
uses the real reused denial audit writer, then reads back the exact row:

    PUSH PERSISTENCE: replayed 734 migrations; failures=0
    PUSH FIXTURE CHECK PASS: unpaired school fixture refused
    PUSH PERSISTENCE PASS: real denial writer persisted and read back one payload-free MESSAGING:PUSH audit row

## LESSONS

Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof
--- | --- | --- | --- | ---
Credentials implied push availability | Shared admission composition before token lookup | `notification-push.service.ts`, former credential-only path | Real-service credentials-without-admission test | Removed guard fails; restored 20-case suite passes
Direct `.then` assumed every test collaborator returned a Promise | Await inside the asynchronous channel mapper | `notification-delivery.service.ts:132`, legacy void-returning transport stubs | Touched-module suite including `fr-025-whole-row.spec.ts` | Initial TypeError; final two complete module runs pass
Payload assertion guessed an unspecified category | Assert the existing empty category for an uncategorized wake | `common/custody/push-wake-hint.helper.ts:106` defines the fallback | Exact transport-payload assertion | Initial received empty string; restored focused suite passes
A fixture inserted a school organization without its school profile | Use the canonical atomic organization/school CTE | `persistence-probe.mjs`, fixture construction; canonical example `scripts/required-leaf-scope.postgres.test.mjs:88` | Probe first asserts rejection of the unpaired form | Both the fixture refusal and paired persistence PASS lines above
A mutation comment consumed the next line | Preserve a trailing newline in replacement markers | Mutation harness template: a replacement comment must end in `\n` | Accept only a behavioral failed test, never a suite parse failure or zero-test run | Invalid syntax run rejected as mutation evidence; corrected capability/release removals each fail one test
Paged whole-file writes and ambiguous repeated provider-array patches were refused | Retain current contents and use explicit scoped repeated replacement for identical test-fixture entries | File-tool partial-read and uniqueness safeguards | Require verified tool success; do not retry a stale unique-match assumption | Refusals changed no files; final ESLint/typecheck and both module runs pass
Ambient TMPDIR differed from the worker scratch contract | Export the explicit worker scratch root and move this job's base coverage there | Shell environment, not application configuration | Inspect emitted coverage directory before keeping evidence | Both retained coverage paths above are under worker scratch

Implementation complete only at this bounded local scope. Grant decisions,
provider approval, signed release authority, activation, canonical full-backend
coverage and FR-022 row registration/credit remain separate owner-controlled
work; this patch supplies none of those approvals.
