# Two-school practice journey driver

This is test-only orchestration, not a release entry point or a claim of a served
stack run. Import `twoSchoolJourney({ stack, founders })` from `journey.mjs` in the
later integration job. There is deliberately no URL, credential-file loader,
Docker command, database reset, operator provision, SQL activation or signer.
The integration owner supplies a trusted adapter, not an arbitrary remote URL.

## Local checks

From the repository root, after the required frozen-lockfile install:

    node deploy/selfhost/practice/two-school/mutation-proof.mjs
    node --test --test-concurrency=1 deploy/selfhost/practice/two-school/journey.test.mjs
    pnpm exec eslint deploy/selfhost/practice/two-school --max-warnings=0

The mutation command starts one child at a time. It removes one assertion family
in an in-memory copy of the driver, requires that family's negative regression
test to fail with exit 1, and checks the disk source remains unchanged. The normal
run after it is the restored proof. `TWO_SCHOOL_MUTATION` is a test-loader input
only; the exported driver has no bypass switch.

`stack.fake.mjs` is a unit double only. Its sample offer, amount and paid-period
length are not tariffs, approved policy, provider simulators, signature tests or
migration-chain proof. Do not bind it to a real rehearsal or report its ledger
as served evidence. The real provider simulators belong to the neighbouring
billing builder. No new package is required.

## Route binding

    node --test --test-concurrency=1 deploy/selfhost/practice/two-school/served-journey.test.mjs

`stack.routes.mjs` binds the port to the real routes of the whole `AppModule` over
the replayed migration chain in an in-process PostgreSQL. No Docker or live
database is used. `stack.clock.mjs` freezes this process's `Date`, which the
application and the database both read; the host clock is never changed.
Stand-ins: the identity provider (HTTP double with signed tokens), the practice
mail capture, the provider second factor, the practice boot policy and search.
The price list is published through the database functions, not the operator
routes. The tenant id and trial start are read from the commit row sign-up wrote.

| Port | State |
| --- | --- |
| register, receiveConfirmation, confirm, openSchool | real sign-up routes |
| snapshot | real standing read; guard answer from a write route that writes nothing; no paid period exists |
| clockRead, clockSet | in-process stack clock |
| describe | observed; `providers` is empty |
| writeRecord | read-only refusal is real; a class stops at `ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE` |
| readRecord, patchRecord, listRecords | `NOT_BOUND`: no class, learner or attendance record can be written |
| exportRecords | `NOT_BOUND`: no export route and no export grant source (OWNER-EXPORT-001) |
| quote, checkout, providerCallback | `NOT_BOUND`: no quote or checkout route; the sign-up payment port refuses |
| requestSecondTrial | `NOT_BOUND`: no route asks for one |

The whole `twoSchoolJourney` therefore stops at `describe`. The served test runs
the driver's own phases up to the first thing the product cannot do. Still
needing a later job: a signed-up school's institution level, academic records and
their isolation, export, a bound payment provider (with the paid, grace and
repayment stages), and a served stack with a live database, Docker and simulators.

## Adapter port

`stack.call(operation, { session, body }) -> Promise<result>` is a closed semantic
port. Names exported in `operations` are NOT invented backend routes, catalogue
ids or generated client operations. The owner must map each to the actual
approved practice operation and its generated wire contract. The unit test
asserts exact handoff fields. Test-only metadata must not be added to HTTP DTOs.
All calls must reject on transport/unavailable/indeterminate outcomes except the
explicit refusal shapes below. Never convert an unavailable operation to success.

`founders` contains exactly two independently controlled synthetic people, each
with `email`, in-memory `password`, `schoolName`, `country`, `institutionType`.
Use Kenya first and a non-Kenyan country second to exercise both providers.
No payment details are passed at registration or opening. An adapter keeps BFF
cookies, CSRF material and any required MFA ceremony in separate private session
handles, never provider tokens in browser JavaScript. Never log these handles.

| Port operation | Input body | Result and binding obligation |
| --- | --- | --- |
| describe | empty | Exactly `{runtime:'practice',database:'empty',clock:'stack-test-clock',providers:['mpesa-simulator','stripe-simulator']}`; independently attest isolated practice identity, zero school/business rows and configured stack simulators. No reset or seed side effect. |
| clockRead | empty | Safe integer epoch milliseconds from the frozen stack-owned test clock shared by lifecycle, guards and snapshot/cache code. |
| clockSet | `{instant}` | Move only that stack clock, drain its due lifecycle work, then allow independent clock readback. No host clock changes or sleeps simulating days. |
| register | `{email,password,intent}` | Opaque registration handle returned by canonical backend-mediated registration. |
| receiveConfirmation | `{registration}` | Proof received by the practice mail transport for this exact registration; no code echo, database lookup or real mail. |
| confirm | `{registration,proof}` | `{session}` with fresh independent founder custody after canonical email proof. |
| openSchool | `{intent,name,country,institutionType}` | Server-derived `{tenantId,schoolId,trialStart,trialEnd,policyVersion}` after verified-founder aggregate, authority and trial opening. No operator invitation reuse. |
| snapshot | `{checkpoint}` | `{tenantId,schoolId,access,guardAccess,cacheUntil,trialStart,trialEnd,paidStart,paidEnd,graceEnd,verifiedPayments}`; observe real protected-request guard access and independent current snapshot. Checkpoint is driver metadata only, not a caller-selectable server state. Nullable period fields remain null until paid. Count verified payment effects for this school, not global callbacks. |
| writeRecord | `{intent,kind,dependsOn,value}` initially | Bind `class`, `learner`, `attendance` to real useful school setup/enrolment/attendance writes with school-authored versioned policies and explicitly configured fixtures. `dependsOn` holds earlier server-returned resource ids, never a caller tenant. Return normalized `{id,tenantId,schoolId,...}`; later no-kind writes are additional attendance work for the same session. Refuse `{refused:'READ_ONLY'}` after trial/grace expiry. Never silently omit an unavailable academic operation. |
| readRecord | `{id}` | Independently read the canonical record, not the prior write response. Same normalized shape as write. |
| patchRecord | `{id,tenantId,schoolId,value}` | Targeted foreign-resource write probe under the other session; both directions must return `{refused:'SCOPE_DENIED'}` and owner readback must remain unchanged. The supplied scope is intentionally foreign input, not authority. |
| listRecords / exportRecords | optional foreign `{tenantId,schoolId}` | Paginate the full bounded workload, return normalized records in creation order; predicates follow authenticated session and ignore/refuse foreign selectors without returning foreign data. This driver's normalization expects only the session's own rows, including during read-only export. |
| quote | empty | `{id,priceVersion,regionVersion,country,activeStudents,amountMinor,provider,...}` from the real immutable pricing engine and enrolment store. No price calculation in this driver. Real adapter must additionally validate exact currency/period/tax/expiry fields against billing's contract. |
| checkout | `{quoteId,intent}` | Opaque attempt bound server-side to this session/school and quote; never browser-supplied amount. Each payment uses a distinct intent; duplicate callback uses exactly the same event. |
| providerCallback | `{provider,event}`, no school session | Submit the simulator's exact event to the real verification/settlement boundary; wait for conclusive reconciliation and return `{outcome:'succeeded'|'failed'}`. Do not call activation directly. |
| requestSecondTrial | `{scope,intent}` | For `school`, retry the existing school's eligibility transition. For `verified-owner-email`, attempt another school/trial with the same verified owner using the neighbouring founder/eligibility contract. Return `{refused:'TRIAL_ALREADY_USED'}` with unchanged snapshot. Do not just map both cases to a cached refusal. |

`stack.simulators['mpesa-simulator'|'stripe-simulator'].deliver({attempt,outcome})`
returns the exact callback event from the real local provider simulator. It does
not itself settle the school. The driver submits and replays it through
`providerCallback`. The fake uses no signatures and is not a provider conformance
test; official-document simulator conformance remains the provider lane's duty.

## Scope and recovery

Both people open concurrently from an attested empty school database; class,
learner and attendance writes interleave across schools with independent readback.
Isolation probes cover direct attendance read/write, plus the complete workload
list/export in each direction with forged foreign scope selectors. The lifecycle
then exercises early Stripe payment, trial end minus one millisecond, exact day
30, retained export/read-only refusal, failed M-Pesa payment, verified reopening,
callback replay, paid expiry, grace end minus one millisecond, exact grace end,
and another verified payment/reopening. Snapshot and guard must agree at every
state checkpoint; trial cache expiry cannot exceed the trial end.

The fixed 30 and 14 day assertions are acceptance expectations from this job's
2026-12-22 orders, not business-policy implementations. The stack supplies the
versioned trial and pricing records. Existing trial semantics remain owned by
BP-SAAS-TRIAL-001; no release profile is enabled by this driver.

Stop on the first assertion/transport error; do not run cleanup against an
unknown target, delete data or return a partial success ledger. Concurrent
branches already in flight may finish before rejection reaches the caller.
After a failed fresh-db attempt, the integration owner must provision a newly
owned empty practice database; this driver deliberately refuses a nonempty one.
No resumable phase ledger, restart recovery, sustained throughput, abuse/cost
ceiling or production-complete claim is made here.
