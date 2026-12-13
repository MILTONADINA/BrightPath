# Gate [6] scheduler catalogue census reconciliation

Base: `9547095e1d` on the assigned `fix/scheduler-census-20261213` worker branch.
Scope: reconcile retained measurements after INV-AUTHZ-156 / ADR-007 Amendment 6;
no route, DTO, catalogue entry, admission policy or application implementation changes.
This is bounded local evidence, not canonical whole-backend verification or release approval.
The task-specific instruction "one commit per check" governs the three check fixes.

## G5.5 — built HTTP census

### Requirement and measured cause

INV-AUTHZ-156 already catalogues ten existing scheduler transports as
`SCHEDULED_JOB` / `CONTROL_PLANE`. G5.5 must continue exercising every compiled
non-catalogued binding and every typed binding. Moving a binding between these
sets does not remove an HTTP assertion or admit scheduler execution.

Before editing the pins, a Node measurement reused `builtBindings()` from
`scripts/release-artifact-http-census.test.mjs` against the freshly built graph.
Like the test it cleared ambient runtime selectors, installed the test's placeholder
environment and changed to an empty temporary directory before importing AppModule.
It joined the compiled scheduled-control-plane catalogue and release entries and
asserted all of the following, not merely a difference in cardinality:

- The stale unmapped-baseline set equals the closed scheduler binding set exactly.
- Each scheduler binding occurs in the compiled graph exactly once.
- Each corresponding release entry has its exact operation id and binding, and
  classes `SCHEDULED_JOB` / `CONTROL_PLANE`.
- Removing just those ten entries from the catalogue restores the old census pins:
  2782 non-catalogued and 122 typed. With them present the counts are 2772 and 132.

Verbatim measurement output:

```text
SCHEDULER_BINDING scheduler.jobs.drain GET /api/v1/internal/jobs/drain
SCHEDULER_BINDING scheduler.payments.cleanup GET /api/v1/internal/cron/payment-cleanup
SCHEDULER_BINDING scheduler.subscriptions.lifecycle GET /api/v1/internal/cron/subscription-lifecycle
SCHEDULER_BINDING scheduler.events.retention GET /api/v1/internal/cron/event-feed-retention
SCHEDULER_BINDING scheduler.communication.outbox GET /api/v1/internal/cron/comm-outbox
SCHEDULER_BINDING scheduler.principals.exit_fence GET /api/v1/internal/cron/principal-exit-fence
SCHEDULER_BINDING scheduler.exports.generate GET /api/v1/internal/cron/cohort-export-generate
SCHEDULER_BINDING scheduler.communication.evidence_expiry GET /api/v1/internal/cron/comm-evidence-expiry
SCHEDULER_BINDING scheduler.audit.integrity GET /api/v1/internal/cron/audit-integrity
SCHEDULER_BINDING scheduler.attendance.notice_dispatch GET /api/v1/internal/cron/tertiary-notice-dispatch
SCHEDULER_DELTA_PROVED non_catalogued=2782->2772 typed=122->132 stale_baseline=10 exact_compiled_scheduler_bindings=10
```

The brief's "10 internal cron routes" means nine `/internal/cron/*` bindings
plus `/internal/jobs/drain`, not ten bindings under the cron prefix.

### Reproduction and verification

Dependencies were synchronized first using
`pnpm install --frozen-lockfile --prefer-offline` (exit 0):

```text
Lockfile is up to date, resolution step is skipped
Already up to date
```

The production build's three steps were executed individually in `backend/`
so Nest used the required 16 GiB heap rather than package.json's appended
6656 MiB override:

```sh
nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 node node_modules/@nestjs/cli/bin/nest.js build
nice -n 10 node scripts/verify-build-artifact.js
nice -n 10 node scripts/verify-build-catalogue.js
```

Verbatim build outputs (exit 0):

```text
PASS: backend build artifact is complete (7949 source modules, 7949 emitted modules, 29318 local edges)
PASS: operation catalogue matches the built artifact (sha256:f5758be1dcc27609bbc0ca6d6f3ef41db06cd7c5d5d524528895f9916847e03c count=3321 built_routes=2911 withheld=326); receipt dist/operation-catalogue.build.json
```

For each named gate run, the exact `node_test_floor` function at
`scripts/ci-local-gates.sh:224-249` was loaded verbatim into `nice -n 10 bash -c`.
Only the selected invocation was executed, never the complete gate script.
Before every heavy command the worker memory guard ran with `--wait 600` and
returned `OK`, not `HIGH`.

Command from gate [6]:
`node_test_floor 'release artifact HTTP census' scripts/release-artifact-http-census.test.mjs 5`.

```text
Before: FAIL: release artifact HTTP census (exit 1, 2/5, floor 5):
Round 1: PASS (5/5, floor 5)
Round 2: PASS (5/5, floor 5)
```

The before/round labels above identify separate executions; the text following
those labels is copied from their command output. The initial failures reported
`expected: 2782`, `actual: 2772` and `expected: 122`, `actual: 132`.

Additional direct run:
`nice -n 10 node --test --test-reporter=tap scripts/release-artifact-http-census.test.mjs`
(exit 0):

```text
# G5.5 HTTP census: non-catalogued=2772 refused-404-disabled=2772
# G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x132
# pass 5
# fail 0
```

Dependent-test discovery across `scripts`, `apps/portal/e2e` and `backend/src`
found the companion `scripts/release-artifact-http-revocation.test.mjs`.
Its direct TAP run exited 0 with `# pass 5` and `# fail 0`.
The closed localhost database is deliberately unavailable in these artifact
HTTP tests; their warnings are not evidence of a live backend connection.

Changed-script lint:
`nice -n 10 backend/node_modules/.bin/eslint --config scripts/agent-tool-eslint.config.mjs scripts/release-artifact-http-census.test.mjs --max-warnings=0`
returned exit 0; the command's success marker was
`PASS: eslint scripts/release-artifact-http-census.test.mjs`.

No backend source module is touched, so module coverage and changed-source-line
coverage are not applicable; no coverage threshold or exclusion was changed.
The existing invariant's meaning is unchanged, so no new clause is introduced.

## G2.1 — shrink-only unmapped-route ratchet

INV-VERIFY-090 / INV-AUTHZ-028 require the committed baseline to equal the
remaining unmapped set. The gate itself identified precisely the ten bindings
listed in the G5.5 measurement as `STALE_UNMAPPED_BASELINE`. Only those rows
were removed; other unmapped cron routes remain in the baseline.

The initial gate command was copied from section [6]:
`node_test_floor 'release catalogue unmapped-route ratchet' scripts/check-release-catalogue-unmapped.test.mjs 9`.
The same verbatim function, memory guard and `nice -n 10` wrapper described above
were used for both reruns.

```text
Before: FAIL: release catalogue unmapped-route ratchet (exit 1, 7/9, floor 9):
Round 1: PASS (9/9, floor 9)
Round 2: PASS (9/9, floor 9)
```

The suite's printed `CONTROL_AUTHORITY_BINDING_MISMATCH` is an intentional
hostile fixture in its first test, not a real-tree failure; the initial
real-tree failure was the ten stale baseline rows.

A Node assertion over `git show 9547095e1d:backend/release-catalogue-unmapped.baseline`
and the exact zero-context baseline diff verified zero additions and ten
deletions and emitted:

```text
BASELINE_SHRINK_PROVED before=3101 after=3091 added=0 removed=10
```

Independent checker commands (exit 0):

```sh
nice -n 10 node scripts/check-release-catalogue.mjs --selftest
nice -n 10 node scripts/check-release-catalogue.mjs
```

Verbatim output:

```text
release-catalogue selftest: PASS (10 cases)
release-catalogue: entries=146 failures=0 catalogue_unmapped_binding_total=3091 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)
```

No catalogue entry was added or edited, so route/DTO generation and the G3.4
catalogue-addition pin do not apply to this change.

## INV-AUTHZ-169 — retained portal-call inventory

Regenerated both retained files using the repository's generator, without
changing the generator, scope, profile or empty allowlist:

```sh
nice -n 10 node scripts/check-portal-release-calls.mjs --write --summary
nice -n 10 node scripts/check-portal-release-calls.mjs --check --summary
```

Both commands returned exit 1, deliberately preserving the existing static
findings rather than suppressing them. Both printed these exact lines:

```text
portal_release_calls OK=45 UNCATALOGUED=4347 NOT-ENABLED=617 failures=4964
portal_release_calls_inventory CURRENT; allowlist_entries=0
```

The bounded task repairs freshness, not those 4964 pre-existing findings.
`CURRENT` is not a release-readiness or clean-call-surface claim.

### Explanation covering every changed inventory row

An independent Node comparison loaded the base inventory via
`git show 9547095e1d:docs/security/inventories/portal-release-calls.json` and
computed `census(ROOT)` from the current generator. It grouped call rows by
all fields except `location`, `column` and `import_chain`, compared the exact
identity multiset including duplicate multiplicities, then compared the
coordinate fields inside each group. It also asserted identical screen rows,
counts and failure total, and that the only changed non-call metadata field
was `catalogue_entry_count`. This avoids mistaking sorted-row movement for a
changed endpoint or verdict.

```text
PORTAL_ROW_PROOF calls=5009 changed=873 semantic_changes=0 added=0 removed=0 metadata=catalogue_entry_count:136->146
PORTAL_COUNTS_UNCHANGED OK=45 UNCATALOGUED=4347 NOT-ENABLED=617 failures=4964
```

The metadata count increases by exactly the ten existing scheduler catalogue
entries. No portal row gains scheduler authority; operation ids, bindings,
requirements, enabled flags, verdicts, expressions and allowlist reasons are
unchanged for every call row.

Every changed call row belongs to one of these two exhaustive source groups:

1. 864 BFF client rows: the shared `createBffWebSessionClient` declaration moves
   from line 77 to 78 in every affected import chain. The six location groups
   below account for all 864 rows. The 96 refresh rows also move column 30 to
   58 because `navigationSafeRefresh(() => send(...))` wraps that call. These
   are coordinate updates to the current navigation-safe session source, not
   new calls or changed census verdicts.
2. Nine feature-flag rows: three existing requests, each repeated under three
   reached screen/shell identities. Their locations and shared instance
   declaration move by 20 lines. The current missing-route-only fallback
   handling precedes these declarations. The JSON/Markdown display order also
   changes because sorting compares their new source-location strings; matching
   semantic identities proves the calls themselves are unchanged.

Exact per-field transition accounting from the comparison (overlapping fields
describe the same rows, so import-chain/column counts are not added to the
location counts):

```text
PORTAL_ROW_CHANGE rows=96 column apps/portal/src/lib/bff/web-session/client.ts:181 30 -> 58
PORTAL_ROW_CHANGE rows=864 import_chain apps/portal/src/lib/bff/web-session/client.ts:77 -> apps/portal/src/lib/bff/web-session/client.ts:78
PORTAL_ROW_CHANGE rows=9 import_chain apps/portal/src/lib/featureFlags.ts:164 -> apps/portal/src/lib/featureFlags.ts:184
PORTAL_ROW_CHANGE rows=96 location apps/portal/src/lib/bff/web-session/client.ts:156 -> apps/portal/src/lib/bff/web-session/client.ts:157
PORTAL_ROW_CHANGE rows=96 location apps/portal/src/lib/bff/web-session/client.ts:169 -> apps/portal/src/lib/bff/web-session/client.ts:170
PORTAL_ROW_CHANGE rows=96 location apps/portal/src/lib/bff/web-session/client.ts:181 -> apps/portal/src/lib/bff/web-session/client.ts:182
PORTAL_ROW_CHANGE rows=96 location apps/portal/src/lib/bff/web-session/client.ts:197 -> apps/portal/src/lib/bff/web-session/client.ts:199
PORTAL_ROW_CHANGE rows=96 location apps/portal/src/lib/bff/web-session/client.ts:78 -> apps/portal/src/lib/bff/web-session/client.ts:79
PORTAL_ROW_CHANGE rows=384 location apps/portal/src/lib/bff/web-session/client.ts:87 -> apps/portal/src/lib/bff/web-session/client.ts:88
PORTAL_ROW_CHANGE rows=3 location apps/portal/src/lib/featureFlags.ts:116 -> apps/portal/src/lib/featureFlags.ts:136
PORTAL_ROW_CHANGE rows=3 location apps/portal/src/lib/featureFlags.ts:145 -> apps/portal/src/lib/featureFlags.ts:165
PORTAL_ROW_CHANGE rows=3 location apps/portal/src/lib/featureFlags.ts:93 -> apps/portal/src/lib/featureFlags.ts:113
```

The Markdown is the generator's projection of the same rows; its 873 changed
rows mirror these coordinate updates and their resulting order. Its verdict
totals remain unchanged.

### Verification and mutation evidence

Exact section [6] command, with the verbatim function and the memory/nice
wrapper described above:
`node_test_floor 'portal release-call census' scripts/check-portal-release-calls.test.mjs 19`.

```text
Before: FAIL: portal release-call census (exit 1, 18/19, floor 19):
Round 1: PASS (19/19, floor 19)
Round 2: PASS (19/19, floor 19)
```

On this head the initial failure was the real-tree retained inventory equality
test (one failing test, rather than the two reported in the earlier discovery).
The unchanged suite checks both regenerated files byte-for-byte, and its
fixture tests continue detecting stale JSON/Markdown and uncatalogued calls.
An additional direct TAP run exited 0 and printed:

```text
# MUTATION_EXPECTED_FAILURE exit=1 UNCATALOGUED /enabled Screen Uncatalogued GET /api/v1/uncatalogued apps/portal/src/Screen.tsx:1
# RESTORED_PASS exit=0 portal_release_calls OK=1 UNCATALOGUED=0 NOT-ENABLED=0 failures=0
# REAL_TREE_VERDICTS OK=45 UNCATALOGUED=4347 NOT-ENABLED=617 failures=4964
# pass 19
# fail 0
```

No application source, signing call, Prisma query, gated route or lifecycle
state was changed. The native-bearer and production-mode-admission-census
files remain outside this worker's diff. Reversal is limited to reverting the
three measurement/freshness commits; it must not undo INV-AUTHZ-156 authority.
