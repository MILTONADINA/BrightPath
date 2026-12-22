# Provider simulators — 2026-12-22

## Scope and completion boundary

Local simulator lane only, based on branch
`feature/provider-simulators-20261222`, launch head
`6260fbb9ddc872518091235970770d3698b9e831`.
The final handoff supplies this report's eventual commit ID; a file cannot include
its own containing commit ID. This is not release admission, graph/code
convergence, a deployment, actual provider settlement, or real message delivery.

Specification integrity: the active job authorizes standalone practice Stripe,
M-Pesa, email and SMS simulators, not changing commercial or identity policy.
The predecessor trace was read in full, including G06/G12/G13 and its G28 handoff
requirements. Its earlier no-trial direction is superseded for this build by the
job's current trial directions; neither is encoded in a provider simulator.
`BLUEPRINT.md:879-915`, `features/feature-36-tenancy-lifecycle.md:26-33`,
`deploy/selfhost/practice/README.md:18-32` and
`docs/evidence/provider-callback-contradictions-verification-20261128.md:87-108`
were read for the relevant boundaries. Provider documentation and the exact
bounded wire contracts are mapped in the new README. Existing backend admission,
production mail refusal, operator/founder authority and release profiles are
unchanged. No new platform invariant or backend route/DTO is introduced.

Implementation conformance: real loopback HTTP self-tests for all providers, a
spawned CLI-to-HTTP capture test, named break/restore assertions, syntax/lint,
source inventories and the requested narrow repository guards were executed.
The unmutated source tests and the mutation copies are separate executions;
mutation copies never replace the working-tree source. Full CI and actual backend
integration are explicitly outside this lane's proof.

## Deliverables by numbered point

1. Small local servers: `server.mjs` selects four standalone services;
   `stripe.mjs` provides PaymentIntent create/confirm/read, request idempotency,
   success/decline events and signed webhooks; `mpesa.mjs` provides OAuth, STK
   initiation, callback and query; `sinks.mjs` provides HTTP email capture and SMS
   sink. `runtime.mjs` provides virtual-time plans, initiation refusal, bounded
   retries, stable duplicates, late delivery, caller-chosen event ordering,
   concurrency claims, capture readback and loopback-only transport. The README
   distinguishes provider-defined shapes from practice fault controls.
2. No real provider key or outbound provider runtime call: credentials and the
   Stripe signing secret are generated at startup and live in memory. Local
   callers obtain them through the synthetic session port, which must not be
   exposed beyond a trusted practice host. No provider environment/file lookup,
   SMTP connection, carrier connection, remote attachment fetch, DNS resolution
   or redirect following is implemented. Callback bytes go only to literal
   127.0.0.1 HTTP ports. Missing/incorrect authorization refuses. This is not a
   hostile-multi-user-host security boundary. Lifecycle and custody limits are
   documented explicitly.
3. README, one `node --test` file per simulator, shared runtime/CLI proof and a
   source-copy mutation runner. The official sources include Stripe docs, current
   Daraja public documentation, Resend API documentation and Africa's Talking's
   linked official SDK documentation/request mapping. No new package dependency.

Files (all below `deploy/selfhost/practice/simulators/`):

- README.md
- runtime.mjs
- server.mjs
- stripe.mjs
- mpesa.mjs
- sinks.mjs
- test-helper.mjs
- stripe.test.mjs
- mpesa.test.mjs
- email.test.mjs
- sms.test.mjs
- runtime.test.mjs
- mutation-proof.mjs

This evidence file is the other changed path. No migration or generated source.

## Tests and exact final result lines

The final provider pass followed the isolated mutation runner in the same serial
foreground invocation:

    node deploy/selfhost/practice/simulators/mutation-proof.mjs && for provider in stripe mpesa email sms runtime; do node --test --test-reporter=tap --test-concurrency=1 "deploy/selfhost/practice/simulators/$provider.test.mjs" || exit "$?"; printf 'PASS %s simulator self-test\n' "$provider"; done

| File / executed expanded node command | Tests | Last node output line | Wrapper confirmation |
| --- | --- | --- | --- |
| `node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/stripe.test.mjs` | 5 | `# duration_ms 523.640959` | `PASS stripe simulator self-test` |
| `node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/mpesa.test.mjs` | 4 | `# duration_ms 465.728583` | `PASS mpesa simulator self-test` |
| `node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/email.test.mjs` | 3 | `# duration_ms 499.87975` | `PASS email simulator self-test` |
| `node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/sms.test.mjs` | 3 | `# duration_ms 565.443291` | `PASS sms simulator self-test` |
| `node --test --test-reporter=tap --test-concurrency=1 deploy/selfhost/practice/simulators/runtime.test.mjs` | 4 | `# duration_ms 627.251792` | `PASS runtime simulator self-test` |

Each file reported `# fail 0`, `# skipped 0`, `# cancelled 0`; totals are 19 tests.
A prior runtime run failed its Host-header test (`200 !== 403`); that test was
corrected to send the actual wire header with node:http and rerun successfully.
No failing check was treated as a pass.

## Break-and-restore proof

Command: `node deploy/selfhost/practice/simulators/mutation-proof.mjs`.
Final output: `MUTATIONS killed 39/39; working-tree sources unchanged`.

Every row below corresponds to an EXPECTED failing assertion with one broken
source copy. The final unmutated tests above establish the retained source's
passing behavior. The runner requires a nonzero child exit, the expected named
`not ok` test and ERR_ASSERTION, not merely a syntax/import error.

| Behavior broken | Mutation IDs / exact representative output |
| --- | --- |
| Late delivery for each provider | stripe-late, mpesa-late, email-late, sms-late; `MUTATION expected-fail stripe-late: not ok 1 - stripe: late duplicate and out-of-order delivery` |
| Stable duplicate for each provider | stripe-duplicate, mpesa-duplicate, email-duplicate, sms-duplicate; `MUTATION expected-fail email-duplicate: not ok 1 - email: late duplicate and out-of-order delivery` |
| Requested out-of-order batch for each provider | stripe-order, mpesa-order, email-order, sms-order; `MUTATION expected-fail sms-order: not ok 1 - sms: late duplicate and out-of-order delivery` |
| Receiver retry delay | stripe-retry, mpesa-retry; `MUTATION expected-fail mpesa-retry: not ok 2 - mpesa: initiation refusal and consumer retry` |
| Initiation refusal followed by caller retry for each provider | stripe-refusal, mpesa-refusal, email-refusal, sms-refusal; `MUTATION expected-fail sms-refusal: not ok 2 - sms: initiation refusal and consumer retry` |
| Stripe success amount, decline, raw signature, idempotency mismatch | stripe-success, stripe-decline, stripe-signature, stripe-idempotency; `MUTATION expected-fail stripe-signature: not ok 3 - stripe: exact creation, idempotency, confirmation and signed raw bytes` |
| M-Pesa success, cancellation, request password | mpesa-success, mpesa-failure, mpesa-password; `MUTATION expected-fail mpesa-password: not ok 3 - mpesa: STK acknowledgment is not settlement; exact callback and query` |
| Email success/failure | email-success, email-failure; `MUTATION expected-fail email-failure: not ok 3 - email: capture exact message only in memory; fail and invalid input` |
| SMS success/failure | sms-success, sms-failure; `MUTATION expected-fail sms-failure: not ok 3 - sms: exact multi-recipient form, failure and no delivery network` |
| Practice marker, callback locality, control auth, capacity, dispatch claim, browser Origin, Host binding, JSON object | practice-marker, callback-locality, control-auth, capacity, dispatch-concurrency, browser-origin, host-binding, json-object; `MUTATION expected-fail host-binding: not ok 2 - runtime: control auth, input limits, host and browser refusal` |
| Provider state applied once; idempotency cache capacity includes failures | provider-state-once, idempotency-capacity; `MUTATION expected-fail provider-state-once: not ok 5 - stripe: old callback replay cannot regress state; failed idempotency cache is bounded` |

Harness self-check output:
`MUTATION harness: unique anchor accepted; missing and ambiguous anchors refused`.
Earlier harness attempts were rejected rather than falsely passed: wrong reporter,
a mutation aimed at the email sibling instead of SMS, and an unexpected startup
leak in a negative test. Their fixes and final reruns are recorded below.

## Other executed checks

- Prerequisite `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`:
  `Lockfile is up to date, resolution step is skipped`; `Done in 1m 36.7s`.
- Explicit `node --check` on all twelve `.mjs` files was executed before initial
  mutation probes; final syntax recheck belongs to the final handoff commands.
- `nice -n 10 pnpm exec eslint deploy/selfhost/practice/simulators --max-warnings=0`
  after the required mem-guard: `PASS simulator ESLint` (shell confirmation after
  zero exit). Memory output: `OK level=1 swap_rate=0p/s available=70.7GB swap_used=0.0GB`.
- `nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest`:
  `selftest OK: 38 probe and ratchet cases hold`.
- `nice -n 10 node scripts/check-tenancy-invariants.mjs`:
  `tenancy invariants: 436 findings (TENANCY-001=430, TENANCY-002=6); 114 current / 114 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9287 tenant-scoped calls scanned`.
  Exit zero; no baseline update and no claim that existing debt is zero.
- `nice -n 10 node scripts/security-inventories.mjs --check`:
  `security inventories: current`. No regeneration needed for this standalone lane.
- `nice -n 10 node scripts/check-backend-jest-mount-scope.mjs`:
  `PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `nice -n 10 node --test --test-reporter=tap --test-concurrency=1 scripts/script-tests-registered.test.mjs`:
  `# pass 15`, `# fail 0`, final line `# duration_ms 257.100209`.

No backend module is touched, so backend module coverage/base comparison and API
generation are not applicable. No Docker, database apply, hosted provider probe,
whole-backend suite, whole-project typecheck or whole-CI claim is part of this proof.

## Ports and owner integration handoff

- `ports`: in-process `startProvider(provider, options) -> { url, close }`; HTTP
  session/control port; Stripe PaymentIntent/webhook port; M-Pesa OAuth/STK/query
  plus caller-supplied exact local callback URL; Resend-compatible email subset;
  Africa's Talking-compatible SMS subset. Tests act as the receiving transports;
  no neighbouring builder's implementation was guessed or imported.
- `catalogue_entries_needed`: none for these standalone local servers. The
  authority-owner job must catalogue/admit any separate backend signup, payment,
  reconciliation or system-mail operations it wires to them; no IDs invented here.
- `module_registration_needed`: none in NestJS for these standalone servers.
  The integration owner binds candidate backend provider ports separately.
- `migrations`: none.
- `not_built`: no requested local simulator omitted. Full provider API parity,
  actual payments/delivery, backend wiring and container-network integration are
  explicitly not claimed, and are documented as integration follow-ups.
- `follow_ups`: bind backend adapters without changing their live fallback or
  admission; retain generated credentials only in custodian memory; supply a
  reviewed callback transport for a separate container network namespace; add
  focused tests and mutation command to the owning CI section (no existing gate
  registration was changed in this lane); run the complete two-school product
  rehearsal and authority-owner convergence outside this worker.

The simulator test files are under `practice/simulators/`, not the separately
registered `deploy/selfhost/tests/` directory. The existing scripts-test
registration check passes but does not automatically execute these new files.

## LESSONS

| Anomaly | Instance fix | Tool/source cause | Earliest class check | Proof |
| --- | --- | --- | --- | --- |
| Official docs' old URLs returned 404; SMS pages returned 403; Daraja GET doc query returned 400 | Used current public Daraja documentation query via POST and linked official SMS SDK docs | README Official sources records current retrieval paths | Extract headings/parameter definitions, not sample credentials or bundled app configuration | `DARAJA OFFICIAL DOCUMENT MpesaExpressSimulate 200` and official SMS source HTTP 200 in this session; no payment API invoked |
| Initial documentation sampling included provider-published sample credential-shaped fields | Did not copy them into source, fixtures or evidence; narrowed subsequent source probes | README source-probe guidance | Keep source probes to headings/field definitions and generate all runtime test credentials | Runtime tests assert generated auth isolation; final source secret scan is part of handoff |
| Tool execution kernel eviction lost an import | Reimported file helpers, then wrote the retained test mapping | Tool output `NameError: name 'write_file' is not defined`; not a repository defect | Import tools in the execution cell that uses them | Subsequent file writes verified; provider self-tests passed |
| Node 26 default test reporter was not TAP | Explicit `--test-reporter=tap` in mutation runner and documented commands | mutation-proof.mjs child spawn | Require named failing assertion and ERR_ASSERTION, never nonzero alone | Earlier `Wrong failure: stripe-late`; final 39/39 expected-fail outputs |
| Initial shell TMPDIR differed from the supplied Hermes scratch path | Exported intended scratch for shell work; mutation runner now constructs the documented Hermes scratch path explicitly | mutation-proof.mjs scratch creation; live shell printed `SCRATCH=/var/folders/s6/3_bslrcn07bbyv1133s8kfkw0000gn/T/` | Do not trust an environment snapshot as live shell state | Final mutation children used `/Users/milton/.hermes/cache/scratch/`; source copies contain no runtime credentials |
| SMS mutation initially hit the email sibling's identical source text | Made replacement anchor provider-specific and swept other repeated anchors | mutation-proof.mjs replaceUnique | Reject missing/ambiguous anchors before spawning tests; positive and negative probes | Earlier `Mutation survived: sms-refusal`; final SMS refusal expected-fail and harness self-check |
| A deliberately broken startup guard opened a server during a negative assertion | Register cleanup even when unexpected startup succeeds | runtime.test.mjs expectRefused helper | Negative-resource tests own and close unexpected resources too | Earlier `Child failed to run: practice-marker` / ETIMEDOUT; final named practice-marker assertion fails normally, not by timeout |
| Fetch did not transmit the custom Host header as assumed | Used node:http for the exact Host-boundary negative request | runtime.test.mjs wire-level request | Assert received wire behavior, then mutate the Host predicate | Earlier `200 !== 403`; final runtime pass plus host-binding expected failure |
| Generic parsed JSON could be null/array | Explicit object-only parser refusal; tests cover both | runtime.mjs readBody | Reject malformed object shapes before provider field access | Final runtime pass plus json-object expected failure |
| Exhausted retries could otherwise be confused with accepted delivery | Distinct exhausted flag leaves delivered false | runtime.mjs dispatch status | Assert exhausted/non-delivered result and no further dispatch | Final runtime bounded-retries test passes |
| Source review found old duplicate delivery could reapply stale provider state and cached rejected requests could bypass record capacity | Apply provider completion once; independently cap idempotency entries, including rejected creations | runtime.mjs dispatch / stripe.mjs idempotency map | Decline then successful reconfirmation then old duplicate; fill failed cache without creating records and retry same/different request IDs | Final Stripe test 5 passes; provider-state-once and idempotency-capacity both produce expected failing assertion |

## Structured lane result

```json
{
  "verdict": "DONE",
  "commits": [],
  "built": [
    { "point": 1, "tests": ["stripe.test.mjs: 5", "mpesa.test.mjs: 4", "email.test.mjs: 3", "sms.test.mjs: 3", "runtime.test.mjs: 4"] },
    { "point": 2, "tests": ["runtime local/authorization/Host/Origin refusal", "ephemeral session isolation", "signed raw-byte callback and retry", "39 killed mutation copies"] },
    { "point": 3, "tests": ["README official-section mapping", "node --test provider files", "spawned CLI transport readback"] }
  ],
  "not_built": [],
  "ports": ["startProvider", "session/control HTTP", "Stripe PaymentIntent and webhook", "M-Pesa OAuth/STK/query/callback", "email HTTP capture", "SMS HTTP sink"],
  "catalogue_entries_needed": [],
  "module_registration_needed": [],
  "migrations": [],
  "follow_ups": ["Backend adapter/admission wiring by integration owner", "Reviewed container callback transport if required", "Owning CI registration", "Full two-school practice rehearsal outside this lane"]
}
```

The empty pre-commit `commits` field is not a claim that no commit was made. The
final audited JSON handoff supplies the exact containing commit from git output.
