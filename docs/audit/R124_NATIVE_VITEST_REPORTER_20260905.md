# Native Vitest evidence: built-in JSON is insufficient for proof admission

This is an author-run diagnostic in an isolated temporary fixture, not a
qualifying proof receipt, application test, or shipping-readiness claim.

## Environment and inputs

Actual installed `vitest/4.1.10 darwin-arm64 node-v26.3.0` was invoked through
`apps/portal/node_modules/vitest/vitest.mjs` with an empty application
environment (`env -i`, fixed PATH/LANG/NO_COLOR/TMPDIR). Working directory:
`/tmp/brightpath-vitest-reporter-review.uks0dn`. No application configuration,
secrets, network services or application database was used. The native CLI was
given a local explicit config, JSON reporter, `--includeTaskLocation`, one
anchored complete-name selector, Node environment and one worker.

## Observations

- A single selected GREEN test inside two nested suites reports four suites
  when an unselected sibling suite is present: all four counted as passed,
  one executed test, all other tests skipped. Current builder requires one
  suite and therefore rejects this genuine positive report.
- The corresponding assertion RED reports four suites: three failed and one
  passed. The native error message starts with `AssertionError`; declaration
  location and assertion-frame line are distinct and present.
- A runtime `Error` whose message contains `AssertionError` and the declared
  assertion marker is serialized as one string in `failureMessages`, not as a
  structured error class. Text matching cannot recover the discarded class.
- A top-level single selected test with BOTH an unhandled Promise rejection
  and the expected assertion failure emits valid JSON, exit 1 and empty stderr.
  Its report contains one failed suite/test but no `unhandledErrors` or `errors`
  fields. The current builder's real `_parse_bound_test_result` accepts these
  unedited bytes as mutation RED when bound to this fixture's test/assertion
  lines. This violates `INV-VERIFY-046`; checking exit 1 alone cannot fix it.
- Running that same fixture with a diagnostic-only lifecycle reporter exposes
  the actual public `onTestRunEnd(modules, errors, reason)` data: reason
  `failed`, one module, and an unhandled `Error` with message
  `UNRELATED_RUNTIME_FAILURE`. Thus the missing information is available from
  the native lifecycle but discarded by the built-in JSON format.
- A second diagnostic lifecycle reporter traversed the actual public entity
  APIs. It observed one start/end, the full suite tree (including the skipped
  sibling), default project name `""`, full test name
  `outer > inner > reviewed red`, declaration line 6, structured error name
  `AssertionError` and parsed assertion frame line 7. Retry/repeat counts were
  zero and flaky was false. These native fields support the proposed adapter;
  this temporary observer is not the canonical implementation.

GREEN exited 0. Assertion RED, runtime Error, assertion plus unhandled rejection
and the lifecycle-probe run each exited 1. Every captured stderr file is empty.
No report bytes were edited to make these observations.

## Required correction — reporter/consumer integrated, qualification still open

Independent reviewer `protocol_proof_review_v2` reached the same conclusion
from installed public API/types and reporter source: use a repository-owned,
versioned canonical reporter (or equivalent lifecycle adapter). It must retain
run-end reason, unhandled errors, module/suite errors, the complete suite/test
inventory including empty suites, structured error names/frames, test options
and retry/repeat diagnostics. Derive aggregate counts from that inventory.

The reviewed proof declaration must explicitly bind project, canonical file,
ancestry/full identity and declaration location, rather than infer expected
identity from the report being admitted. Preserve the distinction between
native `TestCase.fullName` (` > ` separators) and built-in JSON's space-joined
name. Canonical argv and reviewed loader closure must include the actual
reporter bytes. A custom report schema is an adapter-owned contract, not an
invented field in native JSON. Implementation and native hostile regressions
remain required before the affected findings can close.

This is one coherent repair for REVIEW-0905-04/05/07 and the newly reproduced
missing-unhandled-error finding REVIEW-0905-08. Do not apply cosmetic
substring/suite-count patches that leave the missing evidence unavailable.

## Retained file digests

All paths below are relative to the temporary fixture directory above.

| File | SHA-256 |
| --- | --- |
| probe.test.mjs | 20b197671740c661cf2e72a62e5b30bce26fe59fc2244cb3b85054ffa96016f7 |
| vitest.config.mjs | d4293ef3e39a02b25e3d15a4196839f92ca3bb3cde28c6c2a887d2cbaa67148d |
| green.stdout.json | 48d9221133c1c19e72090bddca923b6c14ddff2571182e566963fbda3fdfe506 |
| red.stdout.json | 26306b3219b86193212f0ce4f8b9eb7bcb91daf4cc995d9a3349a1138c30f725 |
| runtime.stdout.json | d0464008a2add998e4430b684f425f15bc701d9a352dd3786024fca0e33a906a |
| unhandled.stdout.json | 11467ae8b0b317244ed69b92feb6b107d0feef4377c94a8472c85500dc1a20e6 |
| unhandled-only.test.mjs | 40a1c1c7d6a00d10bc85702dffcdb48c3cf710af56dff5067fdbf5542609317c |
| unhandled.config.mjs | 03affe416a1c6030c1bbb58781bc953988fe3f8954b8ba52a59ae137faf803f2 |
| unhandled-only.stdout.json | 69d62ba7e96b76e0031be2e27e92628870aa58b4fda7af9799c8fc8645891f16 |
| observe-run-end.mjs | a00b5f0d95fda16b1735c6385e3c927f75768a757932276578a509bb05e6efaa |
| lifecycle.stdout.json | 5a67349bee2684dcd95f1999784f1edded1a37b26c44e6f7b989509e7f9d55e2 |
| observe-entities.mjs | cecade80e5f6f7b14734f62d3ae82d240ff1f8552eb5ea5af31873b831051753 |
| entities.stdout.json | ce65b612e4ee1cd82e7c98a4a1b222af95ed2b2e3d44a475b327cc2e501bc909 |

## Canonical reporter implementation and focused verification

`scripts/masterpiece/vitest-proof-reporter.mjs` now implements the versioned
projection specified by `VITEST_PROOF_REPORT_SPEC.md`. Repository fixtures in
`scripts/masterpiece/fixtures/vitest-proof/` run through the real installed
Vitest CLI, not a simulated native reporter. The Node regression suite checks
nested GREEN/assertion RED, runtime assertion words, unhandled rejection,
dynamic skip, retry, repeat, inverted failure, setup/teardown failure, duplicate
leaf names and skipped/empty suites. Synthetic callback tests cover interruption,
timeout, duplicates, module ownership, late events and malformed native values.
Native interruption/late-process-failure coverage remains open; synthetic
callback tests are not that evidence.

The native dynamic-skip case invalidated a draft assumption: Vitest 4.1.10
replaces its final result during `ctx.skip()` and removes `startTime`, so the
final diagnostic is absent despite execution. The reporter retains the native
options snapshot: `mode: run` for the dynamic skip, versus `skip` for filtered
siblings. Consumer AC6 was corrected to require both an unstarted mode and
absent diagnostics. A setup failure also emits a result callback without a
ready callback; the reporter retains the imbalance and the suite-owned error,
both disqualifying proof rather than pretending the selected test ran.

Independent bounded implementation review caught nonfinite JSON coercion,
missing enclosing-module order, missing auxiliary late-event guards and a
late-console cap ordering defect. Those were corrected and rereviewed. This
was independent source/diagnostic review, not independent suite execution.

Author-run command:

```bash
node --test scripts/masterpiece/vitest-proof-reporter.test.mjs scripts/masterpiece/vitest-proof-reporter.mutation.test.mjs
```

Final result: **54 tests passed, 0 failed/skipped/cancelled, exit 0**, 3375.196ms.
Five tests remove serialization, module-interval, late-invalidation,
auxiliary-callback and unhandled-error controls in imported in-memory mutants;
each original passes, each mutant is caught by an assertion failure, and the
unchanged original passes again. No on-disk source is changed by those mutants.
Earlier failing draft runs are not completion evidence.

Final raw log:
`/tmp/brightpath-r124-pending-proof.MeXvL0/vitest-proof-reporter-final-20260905.log`,
SHA-256 `a7eaf7c4fcb79bad542dbbfe45f19b412f0b4821b21afaa9cba19ae634021ce9`.

| Source | SHA-256 |
| --- | --- |
| vitest-proof-reporter.mjs | 04a85cba64df1e5ba3f8a05ff650e5bc86e0a98947a8638d30b987ec90e5b662 |
| vitest-proof-reporter.test.mjs | 9929e9a5893dfb35e8d239dd0daa05edd0a0a11a4f2f0b4efef9b64f83e917d4 |
| vitest-proof-reporter.mutation.test.mjs | acc6b084875d948664ae1176a526ca28b599e2acb7a5f221bb8c184019f6cd7b |
| fixtures/vitest-proof/native.fixture.mjs | 44b41b1bb62a3eff6b774c0fb3faaf2aeb1a885d0a0498534520aac4b78bf185 |
| fixtures/vitest-proof/vitest.config.mjs | 2bfa0cbbb2847d89330e71c894444595aa9f34d112bc7164b2785724a405cee7 |

The reporter-only result above is historical component evidence. The next
section records consumer integration; neither result is a qualifying receipt
or clean sweep.

## Strict consumer and full decision-path integration

The external source-only builder now replaces its built-in JSON parser with
the versioned consumer, requires reviewed `vitest_identity`, fixes canonical
argv to the repository reporter/location collection/complete-name selector,
and includes reporter bytes in its loader closure. Exact source file identity
comes from the admitted execution root, not a suffix or report-provided path.
All report nodes receive schema, graph, state and option checks. RED requires
the structured assertion name and first parsed assertion-origin frame; a
reviewed line appearing only as a later caller is insufficient.

Independent bounded review caught and rereviewed three integration defects:
any-frame RED matching, unchecked skipped-node retry objects, and lost root
context at final-decision catalog replay. The latter had a real failing
`FIXED_AT_HEAD` regression after four-role receipt validation had passed.
Receipt publication, execution-envelope admission and catalog admission now
pass the independently admitted root through normalized-log parsing.

Final author-run command from the four-file bundle directory:

```bash
PYTHONDONTWRITEBYTECODE=1 python3 -B -m unittest -v \
  test_reseal_builder.ResealContractTests.test_proof_report_rejects_signals_and_noncanonical_failure_exits \
  test_reseal_builder.ResealContractTests.test_vitest_and_playwright_package_runner_shapes_are_fail_closed \
  test_reseal_builder.ResealContractTests.test_vitest_and_playwright_require_one_structured_bound_result \
  test_reseal_builder.ResealContractTests.test_vitest_native_reports_are_admitted_only_for_exact_clean_proofs \
  test_reseal_builder.ResealContractTests.test_vitest_reviewed_identity_is_required_and_drives_exact_argv \
  test_reseal_builder.ResealContractTests.test_vitest_consumer_guard_removal_mutations_are_detected \
  test_reseal_builder.ResealContractTests.test_vitest_four_role_receipts_bind_the_canonical_reporter
```

Session 96008 TERMINAL exit 0: **7 methods PASS, 30.587s**. The methods include
12 actual installed Vitest scenarios, hostile report/identity mutations, five
in-memory consumer guard-removal mutants, all four executed synthetic-framework
roles, proof-set and `FIXED_AT_HEAD` final-decision admission, reporter-byte
substitution rejection, and catalog foreign-checkout rejection for each role.
The full four-role fixture uses a synthetic runner, not the real native CLI;
the native scenarios separately exercise actual reporter-to-consumer behavior.
Foreign-checkout negatives are parser-level; the positive traverses the final
decision integration.

Native one-fact controls prevent vacuous negatives: unhandled RED is bound to
its actual assertion line 9, and removing only the retained unhandled error
admits the otherwise valid report. A native GREEN plus dynamically skipped
sibling is rejected; changing only that sibling's retained mode from `run` to
`skip` admits it, confirming the mode guard matters despite absent diagnostics.
Those deliberately altered reports are test controls, never qualifying proof.

Raw final log under `/tmp/brightpath-r124-pending-proof.MeXvL0/`:
`vitest-integration-final-v2-20260905.log`, SHA-256
`92af0bab4ab74ab03b7d43e1ee278e68792384c5e9a259c2385d3dde04c5712b`.
The failing catalog-root baseline is `vitest-final-decision-baseline-20260905.log`
(26.917s, exit 1), SHA-256
`6e8f86e4f26b0c4b9b9f5f1dadb12e6a507394af89f1c8b95999a9339ac34de9`.

Current bundle member hashes (not an approved manifest):

| Member | SHA-256 |
| --- | --- |
| README.md | 7a9997b060f485cc7f68d10fabde30df403a8b12bd77855eb49c6d7bf8c14e9c |
| reseal_builder.py | 66d10b150a20233324d3d6993f1b7c2a98d103558119e75c763bc43be7ebdf1a |
| dispatch_reinspection.py | 8d598fdd01e86419d3abfcd9b1f887901dd5bae7eeb080a74dcaff3df3f44c2e |
| test_reseal_builder.py | 96fb5bd28b0414c648f67f890175b7ab8afe7a9a125818b95ed7259076da2645 |

Remaining: role-aware reachable loader closure (-06), the other-framework
assertion-class sweep (-05), native interruption/late-process-failure coverage,
aggregate verification and independently admitted settled source/bundle. The
bounded rereviews are source/diagnostic reviews, not independent execution or
qualification. No affected finding is marked CLOSED and no zero is counted.
