# P35 browser-store owner migration — local partial implementation

## Authority and stopping boundary

This is the CTO-authorized follow-up to
`P35_BROWSER_STORAGE_SINK_MEASUREMENT_20261207.md`, not a release receipt or a
code-convergence claim. The owner remains
`apps/portal/src/lib/auth/durable-auth-storage.ts`; its key catalogue and
handle-free cleanup mechanics are split into cohesive helpers under the same
module boundary. The production Semgrep config and every existing baseline
remain unchanged. The new sink detector is still a candidate under `scripts/`.

The migrated census contains 37 former non-owner source files. The only two
remaining source files are:

- `apps/portal/src/components/platform/SupportElevationBanner.helpers.ts`: ten
  direct references, intentionally untouched under the CTO token ruling. The
  exact credential key is `impersonation_token`; its value shape is
  `SupportElevationStartResponse.token: string`, written as `data.token`. No
  stored value was read or printed. This is a finding, not an approved key.
- `apps/portal/src/integrations/supabase/client.ts`: five references in the
  generated client, intentionally untouched. The exact existing
  `(location, kind, rule)` declaration in
  `scripts/session-custody-store-scan.mjs:85-87` is unchanged. There is no new
  file-wide exclusion. ADR-005 transitional non-conformance remains a release
  blocker; the five candidate findings have not been silently waived.

Consequently the sink rule must not be activated in this partial migration.
`impersonation.ts` itself only deletes stale credential carriers; those
operations now use the owner's closed delete-only purge. It offers no credential
read/write operation.

## Implementation boundary

Fixed keys are a closed literal union of non-credential logical names. Scoped
operations assemble the existing physical keys inside the owner: tours per user,
onboarding drafts per user/persona, refunds per payment/amount, attendance
intents per configured session, exit intents per item, approved custody drafts
per full scope, and the two admitted exam-view names. The facades expose value
operations, never raw `Storage` or database handles.

Serialization, corruption handling, best-effort recovery and authorization
policy remain with their existing callers. Enumeration/removal and database
listing/deletion mechanics moved behind the owner; the database capability is
delete-only. There is still no database open/create/write capability and no new
custody or offline approval. Existing durable write/remove acknowledgement
checks remain, but their API no longer accepts arbitrary credential keys.

The cookie banner was extracted to `CookieConsentBanner.tsx` to keep each
formatted portal source below the 300-line cap; its markup/actions are retained.
No generated client, baseline, deployment or database migration was changed.

## Independent regression and revert proof

The old native-key census and its real-engine control battery remain in
`scripts/session-custody-store-scan.test.mjs`. A separate ownership battery
covers the nine named verifier escapes plus bare/dot/bracket access and
shorthand/renamed destructuring for all three stores under `window`,
`globalThis` and `self`, including `let`/`var` variants: 66 hostile shapes. Its
candidate config excludes exactly the owner, not the generated client. The
production config is scanned alongside it so the owner/native legitimate
controls must actually be scanned, not silently absent.

The compiler harness uses the installed TypeScript compiler. Invalid calls
remain unsuppressed virtual sources, with the exact expected TS2345 diagnostic
on every credential operation; accepted preferences and scoped parameters are
positive controls. Both the durable and direct owner APIs are checked.

Commands run in this session include:

- RED:
  `P35_BROWSER_STORE_CONFIG="$PWD/.claude/semgrep/brightpath-invariants.yml" node --test --test-name-pattern='P35 sink ownership' scripts/session-custody-store-scan.test.mjs`:
  `P35_SINK_RED exit=1` (before candidate correction).
- RED:
  `node --test --test-name-pattern='P35 owner API' scripts/session-custody-store-scan.test.mjs`:
  `P35_TYPES_RED exit=1` (before closing the owner API).
- GREEN / mutation / restored GREEN:
  `node scripts/p35-browser-store-mutation.mjs` printed:
  `P35_SINK_COPY_GREEN exit=0 failures=0`,
  `P35_SINK_MUTATION exit=1 failures=67`,
  `P35_TYPES_MUTATION exit=1 failures=1`, and
  `P35_RESTORED_GREEN exit=0 failures=0`. The sink mutant is a real rule-file
  copy under `scripts/`, with only the appended sink guard removed; every byte
  of the accepted old config remains. The type mutation widens only the durable
  factory's public key contract in the compiler host. Neither mutation edits
  production source or config.

## Preservation of existing assertions and fixture changes

No assertion was removed or skipped. Existing arbitrary storage-key fixtures
were moved to admitted non-credential fixtures rather than adding test keys to
the production catalogue:

- `tests/lib/auth/supabase-client.test.ts:27,34,42,49,56,58,66,68`: credential
  key `auth-token` and synthetic session strings -> logical `colorMode`,
  physical `brightpath-color-mode` and light/dark strings. The same
  rejected-write, unacknowledged-remove, cross-tab freshness and verified
  persistence assertions remain. Browser globals replace the raw-handle
  injection seam.
- `tests/components/onboarding/FeatureTour.test.tsx`: `test-tour-key` ->
  `onboarding-tour-completed`; every UI/storage assertion remains.
- Four existing accessibility suites: `test-theme` -> `school-hub-theme` in
  provider fixtures; assertions unchanged.
- `lib/bff/legacy-session-purge.test.ts:44` and
  `tests/security/browser-credential-custody.test.ts:132`: raw purge targets ->
  stubbed browser globals; removed-count, survivor and canary assertions are
  unchanged.
- `tests/lib/offline/no-offline-queue.test.ts:253,271,277`: the old single-file
  deletion boundary -> the exact owner and its database cleanup helper,
  retaining the orchestration file. The no-write assertion now checks every file
  in that boundary, while the whole-source outside-boundary assertion and
  behavioral open/delete canaries remain.

Paths in this section are relative to `apps/portal/src/`.

## Verification status

Focused owner/purge compatibility run:

`pnpm --filter @brightpath/portal exec vitest run --maxWorkers=3 --no-coverage src/tests/lib/auth/supabase-client.test.ts src/tests/lib/auth/browser-store-migration.test.ts src/tests/lib/offline/no-offline-queue.test.ts src/tests/lib/offline/offline-purge.test.ts src/tests/lib/offline/portal-offline-custody.test.ts src/lib/bff/legacy-session-purge.test.ts src/lib/web-session/fr-018-revocation-purge.test.ts src/pages/tertiary/exams-results/__tests__/US-87.12.test.tsx`

returned `Test Files  8 passed (8)`, `Tests  77 passed (77)` and
`P35_OWNER_AND_PURGE_TESTS exit=0`. These are focused tests, not a full portal
suite receipt. An initial new quota test targeted the DOM prototype rather than
the repository's `MemoryStorage` fixture; targeting the actual browser fixture
corrected that test seam without changing the quota assertion.

Additional preservation cases first failed before their migration correction:
`P35_PRESERVATION_RED exit=1`. They pin durable acknowledgement against the same
resolved handle even when the global changes during a write, and retain the
original caller-owned error handling of an unencodable custody scope.
`P35_PRESERVATION_GREEN exit=0` followed the correction; removing just those two
corrections produced `P35_PRESERVATION_MUTATION exit=1` with both tests failing.
They were restored before the following touched-suite run.

The complete selected preservation battery is reproducible with
`node scripts/p35-browser-store-touched-tests.mjs`. It printed
`Test Files  60 passed (60)`, `Tests  487 passed (487)` and
`P35_TOUCHED_TESTS exit=0 selected_files=60 maxWorkers=3`. The selection
includes the two restored preservation cases, the migrated journeys, cleanup and
shared device paths, and every modified existing test. jsdom printed advisory
canvas `getContext()` messages; the tests did not fail or skip them. This is not
a full portal-suite or coverage receipt.

`node --test scripts/session-custody-store-scan.test.mjs` printed
`P35_OWNER_TYPES rejected=240 credential operations suppressions=0`,
`NK Semgrep: 23 fixture groups, 950 portal accesses rejected, 2 scanned legitimate controls, exit 1`,
`P35 sink ownership: 66 hostile shapes rejected; owner/native/test controls retained; scan_errors=0`,
and `P35_CUSTODY_REGRESSIONS exit=0` (111 tests passed, zero failed/skipped).
The nested Semgrep exit 1 is the expected rejection of hostile fixtures, not a
failing regression command.

Formatting completed before touched-file ESLint: `P35_PRETTIER exit=0`, then
`P35_TOUCHED_ESLINT exit=0 files=53` with zero warnings.
`python3 scripts/code-quality-subgates.py god-files` printed
`PASS: 8165 source files scanned with four per-tree floors` and
`P35_GOD_FILES exit=0`. The spec-traceability, tenancy-invariant, OpenAPI
backward-compatibility and response-schema commands each printed its
`P35_CONTRACT_GATE script=<name> exit=0` marker. Existing tenancy findings,
OpenAPI exceptions and schema omissions are not described as zero debt.

`node scripts/p35-browser-store-build.mjs` built 7096 modules and printed
`P35_PORTAL_BUILD exit=0 mode=production canonical_config=true empty_cwd=true envDir=false`.
It uses the canonical Vite configuration and canonical linkage-warning gate, but
runs in an empty owned cwd (the config calls `loadEnv(process.cwd())`), with
Vite's implicit dotenv loading disabled and output under an owned temporary
scripts directory. It therefore does not read repository dotenv files or use a
production configuration secret. Zod annotation and static/dynamic chunking
warnings remain visible and advisory; there was no
missing-export/unresolved-import failure. This local production-mode build is
not a deployment or production-runtime receipt.

### Full invariant ratchet: retained failure and capped retry

The unchanged `SEMGREP_REQUIRED=1 bash scripts/semgrep-invariants-ratchet.sh`
first printed `Semgrep scan errors: 1 (baseline 0)` and
`backend/src/financial/financial.service.spec.ts: Timeout fingerprint=65ff1e665a4d`,
then `P35_FULL_RATCHET exit=1 duration_seconds=609`. That path is outside this
job's write lanes and was not edited. No timeout, error allowance or baseline
was raised to conceal the incomplete scan.

An initial job-limit wrapper was not inherited by Bash: process inspection
showed the command lacked `--jobs=3`. Only that attempt's recorded scan PIDs
64651 and 65080 were stopped; its aborted 43-second exit is not passing proof.

The completed retry used Bash explicitly to export a wrapper that appends only
`--jobs=3` to the real engine. Process inspection confirmed that argument. The
ratchet script/config/thresholds themselves were unchanged, and no other heavy
command ran alongside it:

```sh
bash -c 'semgrep() { command semgrep "$@" --jobs=3; }; export -f semgrep; start=$(date +%s); SEMGREP_REQUIRED=1 bash scripts/semgrep-invariants-ratchet.sh; rc=$?; end=$(date +%s); printf "P35_FULL_RATCHET_JOBS3 exit=%s duration_seconds=%s\n" "$rc" "$((end-start))"; exit "$rc"'
```

It printed `Semgrep scan errors: 0 (baseline 0)`,
`semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)`, `PASS`, and
`P35_FULL_RATCHET_JOBS3 exit=0 duration_seconds=535`. The passing old production
ratchet does not activate the candidate or waive the residual support finding.

### Typecheck and freshness

The first portal typecheck attempt exceeded the foreground 600-second limit:
`[Command timed out after 600s]`, exit 124. A longer background attempt then
printed `portal typecheck: 0 errors (baseline 0, syntax-class 0)` and
`P35_PORTAL_TYPECHECK exit=0`. The final run after the added preservation
corrections compiled `8236/8238 eligible files (2 reviewed exceptions)`, the
153-file E2E/config surface, the five-file Stripe contract and the generated
Supabase client program, all with zero errors. It printed
`P35_FINAL_PORTAL_TYPECHECK exit=0`. The prescribed
`NODE_PATH="$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules" node scripts/check-openapi-freshness.mjs`
then ran serially and printed
`PASS: backend/openapi.json exactly matches a fresh deterministic export` and
`P35_OPENAPI_FRESHNESS exit=0`. No backend export file or generated client
projection needed a change.

The final candidate measurement printed
`P35_MIGRATION_CENSUS migrated_files=37 residual_files=2 residual_references=15 scanned=4919 scan_errors=0 sink_enabled=false`.
The mutation runner was repeated against the final owner source, again producing
the two expected failing mutations and restored GREEN. The restored preservation
suite passed separately (`P35_FINAL_PROOFS_RESTORED exit=0`). These checks do
not authorize activating the sink rule while the two residual files remain.

## Census reproduction

Run the real candidate scan, then summarize it:

```sh
semgrep scan --project-root . --disable-version-check --no-git-ignore --metrics=off --jobs=3 --quiet --config scripts/p35-browser-storage-measurement.yml --json-output=scripts/p35-browser-storage-migration-scan.json --exclude apps/portal/src/integrations/supabase/types.ts --exclude apps/portal/src/types/database.types.ts apps/portal/src
node scripts/p35-browser-store-report.mjs --write
npx prettier --write scripts/p35-browser-storage-migration-summary.json
```

The compact checked-in projection is
`scripts/p35-browser-storage-migration-summary.json`. It records exact scan
membership for every migrated file, source/config SHA-256 bindings and the raw
report digest. The full Semgrep JSON is an ephemeral scan artifact. A
finding-bearing measurement exits zero by design; it is not a passing
enforcement gate. Activation still requires resolving the residuals without
widening the recorded exception and a complete zero-error, zero-new-finding
canonical ratchet.
