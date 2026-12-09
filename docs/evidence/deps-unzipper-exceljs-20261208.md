# GHSA-2756-j7rr-9464: unzipper / ExcelJS consumer evidence

## Scope and authority

Bounded dependency remediation under INV-SEC-067 and the task's round-c CTO
ruling: take the published 0.12.4 remediation, prove extraction
non-reachability, retain the upstream defect honestly, and add a regression
invariant. This is local dependency/consumer evidence, not canonical
full-backend verification, code convergence, release admission, deployment or an
upstream issue submission.

The checkout's interrupted work was read and retained: both scoped overrides and
both package-manager lockfile changes were already present. Its two failing
upstream containment assertions are preserved, unchanged, in the explicitly
named `scripts/repro-unzipper-containment.mjs`, not relabelled as passing tests.

## Baseline and smallest remedy

The production adapter in `scripts/ci-local-gates.sh` gate [77] was reproduced
against the committed manifests/lockfile in an isolated baseline directory. The
same production scan and adapter options were used:

    pnpm audit --prod --json > "$SC_AUDIT_DIR/pnpm-audit.json" 2> "$SC_AUDIT_DIR/pnpm-audit.err"
    SC_AUDIT_STATUS=$?
    node scripts/check-supply-chain-exceptions.mjs --selftest
    node scripts/check-supply-chain-exceptions.mjs --pnpm-audit "$SC_AUDIT_DIR/pnpm-audit.json" --audit-status "$SC_AUDIT_STATUS" --threshold HIGH

Observed baseline:
`supply-chain-exceptions: FAIL FINDING_ABOVE_THRESHOLD pnpm-audit:GHSA-2756-j7rr-9464`,
adapter exit 1. A programmatic traversal of the committed pnpm v9
importers/snapshots established both paths:

- `backend > exceljs@4.4.0 > unzipper@0.10.14`
- `apps/portal > exceljs@4.4.0 > unzipper@0.10.14`

`npm view 'exceljs@4' version dependencies.unzipper --json` returned releases
4.0.0 through 4.4.0, all with unzipper `^0.10.11`; there is no same-major
published release using the advisory's patched range. Therefore the remedy is
`exceljs>unzipper: 0.12.4` in the root pnpm overrides and the equivalent nested
`exceljs: { unzipper: "0.12.4" }` npm override in `backend/package.json`. There
is no local package patch and no new advisory exception.

The pnpm selector is mirrored in `pnpm-workspace.yaml`, as required by gate [7]
for pnpm 9 / pnpm 10+ parity. The continuation explicitly authorized this
workspace-manifest edit. The gate's own Python adapter reports `PASS`, exit 0;
gate [7c]'s exact-map/lock and representative runtime smokes also pass, exit 0.

Lock regeneration used the installed managers, not a reinstall:

- `pnpm install --lockfile-only --ignore-scripts --offline` (pnpm 9.15.4),
  exit 0.
- From backend,
  `npm install --package-lock-only --ignore-scripts --no-audit --offline` (npm
  12.2.3), exit 0.

The pnpm importers and format 9 are unchanged; all 16 changed snapshots are
ExcelJS or the old/new unzipper dependency closure. The npm format remains 3;
all 94 changed package entries belong to the old/new unzipper closure. The large
npm deletion is removal of obsolete `binary`/`traverse`/typed-array helpers,
`fstream`, its nested dependencies and unzipper's old stream/polyfill tree, not
unrelated dependency upgrades. Added/updated production requirements include
bluebird 3.7.2, fs-extra 11.3.1, node-int64 and fs-extra's existing helpers. The
programmatic closure checks each reported `unrelated=0`.

`pnpm --filter backend --filter @brightpath/portal why unzipper --prod` now
reports `exceljs 4.4.0 -> unzipper 0.12.4` for both surfaces.

## Changelog and compatibility risk

Reviewed upstream release notes at
https://api.github.com/repos/ZJONSSON/node-unzipper/releases?per_page=100 and
https://api.github.com/repos/ZJONSSON/node-unzipper/releases/tags/v.0.11.2, plus
the upstream v.0.11.2-to-v0.12.3 commit comparison and installed sources. The
API has no v0.12.4 release-note entry/tag in the retrieved list; do not infer
that the advisory version proves its containment implementation correct.

- 0.11 removes ancient-Node stream/Buffer polyfills and the `binary` dependency,
  breaks up the large promise chain to reduce memory use, normalizes Windows ZIP
  traversal names on Unix, and uses `stream.pipeline` to propagate errors across
  piped streams. Installed `lib/parse.js:1-15` in 0.10.14 versus 0.12.4 confirms
  removal of the fallback imports and introduction of `Stream.pipeline` and
  `parseBuffer`.
- 0.12 replaces unmaintained fstream extraction with fs-extra, now creates empty
  archive directories, replaces big-integer with node-int64 for large encrypted
  files, upgrades bluebird and fixes ZIP64 extra-field parsing. Open streaming
  also limits reads to the requested length. These are parsing/stream-lifecycle
  and extraction changes, not a risk-free patch-line substitution.

## Reachability, with source spans

Installed package paths below are relative to
`node_modules/.pnpm/exceljs@4.4.0/node_modules/exceljs/`:

- `lib/stream/xlsx/workbook-reader.js:5` is the ExcelJS import of unzipper;
  `:82-83` calls only `unzip.Parse({forceStream: true})` and pipes input into
  it. Deferred worksheet storage at `:113-127` uses `tmp.file`'s generated path,
  not the archive's entry pathname. It does not use `Extract` or `Open.extract`.
- Current application imports do not instantiate that streaming reader.
  `apps/portal/src/lib/excel-utils.ts:138-145` calls `Workbook.xlsx.load` with
  the uploaded ArrayBuffer; ExcelJS `lib/xlsx/xlsx.js:279-315` uses JSZip's
  `loadAsync` and in-memory entry content/PassThrough streams. XML is chunked at
  16 KiB, but that is not a size-based switch to a filesystem/streaming reader.
- `apps/portal/src/components/import/bulk-import/useImportWizard/useImportWizard.ts:82`
  calls `readExcelFile`; onboarding's
  `apps/portal/src/components/onboarding/steps/imports/hooks/classesImportParsers.ts`
  imports the same helper. Other spreadsheet import consumers share it. NestJS's
  bulk import receives parsed mapped rows, not ZIP bytes
  (`backend/src/import/dto/bulk-import.dto.ts:25-36`).
- Backend exports are `backend/src/export/export-formats.service.ts:27-56` and
  `backend/src/finance/finance-report-workbook.helper.ts:83-134`, serialized by
  `backend/src/finance/finance-reports.controller.ts:111-118` with
  `xlsx.write(res)` to the HTTP response, not a filesystem destination. Portal
  builders instantiate `Workbook` and use `downloadWorkbook`/`xlsx.writeBuffer`,
  not unzipper APIs. ExcelJS `lib/xlsx/xlsx.js:643-647,685-688` routes buffer
  and response writes through ZipWriter; `lib/utils/zip-stream.js:2,21,38-40`
  uses JSZip, not extraction.
- The browser package entry (`exceljs/package.json:18-19`) is
  `dist/exceljs.min.js`; `lib/exceljs.browser.js:25-36` exports Workbook and
  enums, not the Node streaming reader. A separate browser-distribution probe
  loaded that installed bundle, imported bytes from the real backend export,
  verified the literal apostrophe/formula leader and numeric cell, and asserted
  that `stream` is absent (exit 0). Node emitted its experimental
  localStorage-unavailable warning; this is not a browser UI/build receipt.
- No current application source imports unzipper directly. The new
  `brightpath-no-direct-unzipper` invariant rejects module literals, including
  aliases, dynamic imports/requires, loader aliases and internal subpaths across
  backend, portal, marketing, shared TypeScript and Edge source. Banning the
  direct module boundary is deliberately stricter than matching a receiver named
  `unzipper.Extract`, which an alias could bypass. Deliberately obfuscated
  computed module names are not a promise made by this lexical detector.

## Upstream report reproduction — expected failure, not a passing gate

On installed unzipper 0.12.4:

    node --test scripts/repro-unzipper-containment.mjs

Both tests first prove normal `nested/safe.txt` extraction. The ZIP also
contains `../dest-evil/escaped.txt`, while the destination is a sibling `dest`
directory inside a fresh, cleaned-up local scratch directory. Both containment
assertions then fail:
`Extract: sibling-prefix archive entry escaped the extraction root` and
`Open.extract: sibling-prefix archive entry escaped the extraction root`; exit
1, two failing assertions. No test assertion was removed or weakened.

Installed unzipper `lib/extract.js:23-25` and `lib/Open/directory.js:160-162`
use `extractPath.indexOf(opts.path) != 0`. A resolved sibling named `dest-evil`
still begins with `dest`, so it passes that test. A future upstream fix needs a
resolved path-component containment check (and its own symlink policy), not just
this prefix. No dependency patch is applied in this task.

Dependency triage disposition: "advisory cleared by version; upstream
containment incomplete; not reachable from BrightPath (evidence)". See
`docs/audit/DEPENDENCY_TRIAGE.md`.

## Consumer and security proofs

- `backend/src/export/exceljs-consumer.spec.ts` uses real application export
  code and real ExcelJS parsing. It proves XLSX literal text/type and numeric
  preservation, CSV neutralization of `= + - @ TAB CR`, and finance workbook
  money/currency/text serialization. XML 1.0 normalizes CR to LF on readback;
  the exact expected string still starts with the safety apostrophe.
- `apps/portal/src/tests/lib/exceljs-consumer.test.ts` uses the real portal
  export/download/import path, mocking only browser download/File API seams. It
  also invokes the real backend export code in an isolated ts-node process and
  reads its 20,001-row workbook through the portal's real import code, checking
  first dangerous cells, final row, count and worksheet XML above the 16 KiB XML
  chunk size. There is no application streaming-selection threshold. This is
  format compatibility evidence, not approval to submit 20,001 rows to the
  backend's bounded bulk-import API or a low-end-device performance receipt.
- The malicious workbook actually contains raw `../` ZIP entry names before
  parsing. The import returns its expected safe data and assertions prove zero
  filesystem write/open calls, including the fs/promises boundary. A truncated
  workbook rejects instead of returning partial data.
- The wizard upload limit is tested at exactly 10 MiB and one byte above it. No
  inflated ZIP-size, entry-count or compression-ratio guard exists in the shared
  importer; compressed-size validation is not ZIP-bomb protection. This
  pre-existing limitation remains visible in dependency triage, not silently
  claimed as fixed by the version bump.
- `node --test scripts/unzipper-reachability.test.mjs` rejects 50 hostile import
  forms across five application surfaces and allows five in-memory ExcelJS
  controls. It is wired into gate [77] with a one-test floor; the source rule is
  wired through the existing gate [8] invariant ratchet. A fixture mutation
  replacing the guard with an impossible pattern fails with
  `missing extraction reachability guard: backend/src/hostile-0.ts` (exit 1);
  the restored production rule passes (exit 0).

## Executed checks

The final continuation reran the checks below in this session. Focused
diagnostic suites are not the prohibited whole backend suite:

- Backend format/finance/exporter/controller suites: 13 suites / 712 tests,
  exit 0. The additional finance module consumer suite: 1 suite / 8 tests,
  exit 0. Every Jest invocation used explicit `--runTestsByPath` and
  `--maxWorkers=3`.
- Portal spreadsheet consumers and callers: 35 suites / 324 tests, exit 0,
  selected by source references to ExcelJS, the Excel helpers, spreadsheet
  safety, templates, finance workbook and import parsers. Vitest used
  `--maxWorkers=3`. Existing UI doubles emitted React/MUI DOM/select/ref/act
  warnings and an i18next initialization warning; no test failed and those
  unrelated test fixtures were not edited.
- The separately rerun real portal/cross-surface workbook proofs: 5 tests, exit
  0, including the 20,001-row import and raw traversal-entry workbook.
- Supply-chain adapter, override consistency and reachability suites: 25 tests,
  exit 0. Override-consistency selftest and live check: exit 0.
- Backend
  `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`:
  exit 0. Focused backend and portal eslint: exit 0 after prettier.
- Spec traceability, tenancy invariants, OpenAPI breaking, OpenAPI response
  schemas and fresh deterministic OpenAPI export: each exit 0. The OpenAPI
  artifact was not edited; no generated client regeneration is needed.
- `pnpm --filter @brightpath/portal typecheck`: exit 0;
  `portal typecheck: 0 errors (baseline 0, syntax-class 0)`, exact app and E2E
  membership proved, dedicated Stripe/Supabase-client programs compiled. The
  interrupted run's earlier compile began before the new test existed and
  correctly failed exact source membership; it is not reported as passing.
- `SEMGREP_JOBS=3 bash scripts/semgrep-invariants-ratchet.sh`: exit 0;
  `Semgrep scan errors: 0 (baseline 0)` and
  `semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)`.
- Lockfiles were regenerated again offline with the installed managers. A
  raw-block and resolved-dependency-closure comparison against HEAD verified 15
  pnpm package blocks, 16 pnpm snapshots, and 94 npm package entries changed,
  each with `unrelated=0`. All pnpm importer blocks and lockfile formats remain
  unchanged. The exception register, Semgrep scalar/fingerprint/error baselines
  and both portal typecheck baselines were byte-unchanged.
- Restored extraction invariant after the deliberately impossible-pattern
  mutation: exit 0, 50 hostile imports rejected, 20,871 application source files
  scanned across five surfaces, direct imports 0. The mutation itself exited 1
  at the expected `missing extraction reachability guard` assertion.

Production advisory step after remediation, same adapter/options as baseline:
`supply-chain-exceptions: PASS exceptions=1 evidence=1`, adapter exit 0. The raw
production audit scanner status remains 1 for its other registered findings;
this is an adapter/gate PASS, not a claim of a zero-finding raw audit. The
existing exception register and both Semgrep baselines were checked
byte-unchanged from HEAD (exit 0). No threshold was raised.

## Containment and recovery

Do not use either unzipper filesystem extraction API in application code.
Reverting the overrides alone reintroduces the advisory and the HIGH production
adapter fails closed. If a consumer regression is found, retain the extraction
invariant and use a separately reviewed forward dependency fix; do not add an
advisory mute or claim that 0.12.4 repaired upstream containment. No deployment,
Supabase operation, secret access or external write is part of these receipts.
