# Vitest proof report contract — version 1

Normative refinement of `INV-VERIFY-046`. Implementation/admission status is
tracked in `docs/audit/R124_INDEPENDENT_REVIEW_20260905.md`; this specification
does not assert that the complete dispatcher/consumer integration is finished.

## Boundary

The canonical repository-owned reporter is
`scripts/masterpiece/vitest-proof-reporter.mjs`. It observes Vitest's public
reporter lifecycle and public TestModule/TestSuite/TestCase APIs. Its bytes and
helpers MUST belong to the reviewed loader closure and exact canonical argv.
The executor separately binds the actual framework/runtime version; the
reporter MUST NOT infer that version from an unrelated package installation.

Built-in Vitest JSON is not sufficient: it omits unhandled errors and run-end
reason, discards structured error classes, and counts suites without emitting
the inventory. The native evidence is retained in
`docs/audit/R124_NATIVE_VITEST_REPORTER_20260905.md`.

## Closed adapter-owned schema

These are the adapter's fields, not claims about built-in JSON. No field may
be silently dropped. Optional native facts become explicit `null`; missing
facts MUST NOT be replaced with fabricated passing state or diagnostics.
Values that JSON cannot preserve (including nonfinite numbers, functions,
custom-prototype objects and cyclic graphs) MUST fail emission before
serialization; they may never turn into valid `null`/absence.

```text
{
  schemaVersion: 1,
  reporter: "brightpath-vitest-proof",
  reporterVersion: 1,
  framework: "vitest",
  run: {
    startCount, endCount, reason, timeoutObserved,
    unhandledErrors, protocolErrors, consoleLogs
  },
  modules: [{
    id, file, projectName, state, errors,
    lifecycle: {startCount, endCount},
    suites: [{
      id, parentId, name, fullName, location, state, errors, options
    }],
    tests: [{
      id, parentId, name, ancestry, fullName, location, state, errors,
      options, diagnostic, lifecycle: {readyCount, resultCount}
    }]
  }]
}
```

- `location` is `null` or `{line, column}` from native declaration metadata.
- `options` retains `{mode, fails, retry, repeats}` for both suites and tests.
  Unset values are `null`. A native retry object is retained, not coerced to 0.
  The supported JSON retry object has only optional `count` (nonnegative
  integer) and `delay` (finite nonnegative number); native RegExp/function
  conditions are unsupported and must refuse. All nodes receive shape checks,
  including skipped siblings. Active nodes may have effective retry count zero
  but may not have configured or observed positive retries.
- `diagnostic` is `null` if native `diagnostic()` is absent, otherwise exactly
  `{startTime, retryCount, repeatCount, flaky}`. In particular, missing
  diagnostics are not a zero-count execution record.
- Each error retains exactly `{name, message, stack, stacks, cause}`. Missing
  name, raw stack, parsed stacks or cause is `null`. A parsed stack frame
  retains `{file, line, column, method}`. A cause is another error record;
  cyclic or excessively deep cause chains fail emission rather than disappear.
  Primitive error causes are unsupported in this version and fail emission;
  they must never be silently dropped or interpreted as absence.
- `consoleLogs` retains native `{type, content, taskId, time, origin}` with
  absent optional facts explicitly null. Log text is diagnostics, not verdict
  evidence or a substitute for structured errors.
- Module and test lifecycle counts retain actual callback observations. A
  callback outside the active run or a duplicate/out-of-order callback records
  a protocol error. Skipped tests may legitimately receive synthetic ready/
  result callbacks; callback count alone does not establish execution.
  Test events must occur inside their owning module's active interval and
  retain that ownership through the final inventory. Auxiliary module, suite,
  hook, annotation and artifact callbacks outside the active run record a
  protocol error as well.
- A post-report timeout, console event or lifecycle event MUST invalidate the
  output (an additional JSON document is sufficient because admission accepts
  exactly one). It cannot silently change only in-memory state after emission.

## Consumer acceptance criteria

1. Strictly parse one complete report; reject extra documents, unknown keys,
   malformed types, nonfinite numbers and missing fields. Require the exact
   reporter/schema versions and independently bound runtime/closure/argv.
2. Require one start and end, no protocol errors, no timeout, no unhandled
   errors, and one module. The run reason MUST be `passed` for GREEN or `failed`
   for RED, never `interrupted`. The executor separately enforces exits 0/1.
3. Require exact reviewed repository/file/project, ancestry/full identity and
   declaration line/column. Expected identity comes from the independent
   reviewed declaration, never from the report being admitted. Native fullName
   uses ` > ` separators; CLI name selection uses its actual native semantics.
   `vitest_identity` in the reviewed declaration binds `project_name`,
   `ancestry`, `full_name`, and `column`; the source quote binds file/line.
   Canonical argv includes the repository reporter and `--includeTaskLocation`
   with an anchored complete space-joined name selector. A nonempty literal
   project adds `--project`; the empty default omits that flag. Wildcard and
   negated project selectors are unsupported, not substitutes for exactness.
   The admitted execution root must survive every log-replay path, including
   final-decision catalogs whose roles contain artifact bindings rather than
   runner recipes. Neither report nor artifact-provided cwd can supply it.
4. Validate unique node IDs, complete parent references, acyclic ancestry and
   coherent full names. Preserve empty/skipped suites. Reject pending/queued
   nodes and any module/suite-owned error. A failed ancestor is allowed only
   when the selected RED test is its failed descendant and it has no own error.
5. Exactly one selected test must have completed in the required passed/failed
   state with real diagnostics and complete ready/result observations. Reject
   retry/repeat/flaky behavior and inverted failures for the selected test and
   active ancestry. Do not reject an unexecuted sibling solely for configured
   retry/fails options.
6. Every other test must be unexecuted skipped/todo without errors or populated
   diagnostics, and with retained `options.mode` exactly `skip` or `todo`.
   Vitest 4.1.10 replaces final timing data during `ctx.skip()`: absent
   diagnostics alone do not prove non-execution. A skipped sibling whose
   retained mode is `run`/`queued`, or whose diagnostics show execution, MUST
   refuse. Do not rewrite retained mode from the final result state.
7. GREEN has no test errors. RED has the supported exact structured assertion
   name and its first parsed frame at the independently reviewed assertion
   file/line. The pinned native producer must expose that assertion-origin
   frame first: this version strips no dependency frames and never searches
   later caller frames to rescue a different origin. Thus
   missing name/frames, runtime errors containing assertion words, misleading
   causes and another assertion's frame MUST refuse. Source/runtime are part
   of the reviewed TCB; serializable error fields are not unforgeable objects.
8. Derive counts from the retained inventory and diagnostics. Never replace
   the previous hardcoded suite count with an unchecked arbitrary count.

## Required verification

Unit checks cover projection, explicit absence, graph/lifecycle recording,
duplicate and late events, timeout, structured errors/causes, options and
diagnostics. Native runs cover nested GREEN/assertion RED, skipped and empty
suites, dynamic skip, duplicate leaf names, setup/teardown failure, unhandled
errors, interrupted/late-failure runs, misleading runtime messages and retries.
Consumer tests additionally mutate identity, types, graph/counts, error class/
location, lifecycle and process status against meaningful positive baselines.
Guard-removal/mutation checks and independent review are required before
qualification. Reporter-only tests do not close the consumer integration.
