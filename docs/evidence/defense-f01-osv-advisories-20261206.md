# Defense F01 — OSV advisories against dev and dependency gate [77]

Triage only; recorded on 2026-12-07 UTC for the 2026-12-06 defense scan. No dependency, application, gate, exception, tracker or release-state change is made by this document.

## Bound inputs and result

- Checkout and `origin/dev` at inspection: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`; branch `docs/def-f01-osv-advisories-20261206`, initially clean. This is a snapshot, not a claim about a subsequently advanced remote.
- Read-only baseline: `/Users/milto/Projects/BrightPath-runtime/security-lab/evidence/20261206/osv-dev.txt`, attributed by tracker T09 to dev `90e4486ce5`. Its 27 advisory/version rows cover 12 package names and 16 package/version pairs. The scanner's “16 packages” summary counts versions, not distinct names.
- Read-only tracker: `/Users/milto/Projects/BrightPath-runtime/security-lab/DEFENSE-TRACKER.tsv`, rows T09 and F01. F01 mentions PRs #849/#850; this task explicitly requests #849/#859, which are the two checked here. #850 was not assessed.
- Result: 5 baseline rows are fixed in this checkout, and 22 remain resolved and flagged by the refreshed OSV scan. Of the remaining rows, 1 blocks the production advisory evaluator, 4 are reported but below its HIGH threshold, and 17 are dev-only versions excluded by `--prod`. None has an advisory exception.
- “Fixed” below means that the affected version is absent and its replacement exceeds the advisory's patched version in both applicable locks. It does not claim a runtime exploit test, deployed remediation, tracker closure or a clean dependency tree.

### Input SHA-256

Captured with `shasum -a 256 pnpm-lock.yaml backend/package-lock.json apps/flutter/pubspec.lock security/supply-chain-exceptions.json scripts/ci-local-gates.sh scripts/check-supply-chain-exceptions.mjs` (exit 0):

```text
1cd5b4b6e74bb0cf22ed78847ea5bb105fe8a3bad4b804f5d6be374771d5cd14  pnpm-lock.yaml
f6db5894b72f68e9886ecbc191d8313f022c28ba872374164d1bdde4359e9b7e  backend/package-lock.json
f44770ff7da70974852f9a40b645f102699bb0008650675b868aa903b731383a  apps/flutter/pubspec.lock
5e4550269d53a61c8a08ff5efa943976fceed84eba10880547dbe2cca9dcb208  security/supply-chain-exceptions.json
97b0e86061f8145bc038ba228d687ed2993c06a9b7823ac33dccac1d5cc3435b  scripts/ci-local-gates.sh
00b90dc1a8da35a10e298be40e27c2ca2d8453d453b0d25b65940f2831d21cc8  scripts/check-supply-chain-exceptions.mjs
```

## What gate [77] does and does not see

`scripts/ci-local-gates.sh:2503-2531` runs `pnpm audit --prod --json`, the exception checker's selftest, then `check-supply-chain-exceptions.mjs --pnpm-audit <report> --audit-status <status> --threshold HIGH`. It does not feed OSV results, the backend npm lock or Flutter's pub lock into this dependency-advisory check. Development-only paths are outside this audit's population; LOW/MODERATE reports are not failures. This is narrower than a full-lockfile OSV scan, not an exception mechanism.

The actual implementation rejects incomplete/expired exceptions, missing targets, scanner errors, zero population, unknown severity, and unwaived findings at or above threshold (`scripts/check-supply-chain-exceptions.mjs:53-116,148-190`). It uses exact finding IDs, not a package-wide waiver. Gate [7] binds root/workspace overrides, [78] binds root/backend overrides, and [7c] checks consumer compatibility; these are not additional OSV advisory feeds.

`security/supply-chain-exceptions.json:4-11` contains exactly one entry:

- ID `trivy:DS-0002:scripts/ops/runner/Dockerfile`, expiry `2026-12-18`, owned by platform-ops with local-runner compensating controls. It is live at inspection, but covers a container configuration finding, not any of the 27 GHSA rows. No GHSA/CVE advisory exception is registered. Expiry does not grant an advisory waiver.

### Actual execution in this session

`osv-scanner --version` (exit 0): `osv-scanner version: 2.7.1`; `osv-scalibr version: 0.5.3`.

Refreshed online using only explicitly named lockfiles, not a recursive repository walk:

```sh
osv-scanner scan source --lockfile pnpm-lock.yaml --lockfile backend/package-lock.json --lockfile apps/flutter/pubspec.lock --format json
```

OSV exit 1 means findings, not PASS. The JSON was parsed before reducing it to these actual results:

```text
OSV_EXIT_CODE=1
F01_SCAN package-lock.json advisory_rows=14 package_names=5
F01_SCAN pnpm-lock.yaml advisory_rows=22 package_names=10
F01_SCAN pubspec.lock advisory_rows=0
```

The backend's 14 rows overlap the workspace's 22; they are not 14 additional baseline findings. All 22 workspace tuples match still-open baseline tuples; no new workspace tuple was needed for this reconciliation. Flutter was scanned (211 packages); its Dart `glob` is 2.1.3 (`apps/flutter/pubspec.lock:609-616`), not npm glob. None of these 27 npm tuples is a Dart dependency finding. No general native-security clearance follows.

`pnpm audit --prod --json` returned exit 1, population 1043, with 1 HIGH, 3 MODERATE and 1 LOW advisory. The actual emitted IDs were:

```text
AUDIT_ADVISORY GHSA-474x-hrwr-fgx4 fast-xml-parser low
AUDIT_ADVISORY GHSA-6jcc-5g8w-32mx i18next moderate
AUDIT_ADVISORY GHSA-7cfw-w2rf-f3jc fast-xml-parser moderate
AUDIT_ADVISORY GHSA-w3gc-668g-rf8f cross-spawn high
AUDIT_ADVISORY GHSA-c6wh-w8c3-cv3g glob moderate
```

The real `pnpmAuditEvidence`, `loadRegister`, `runCheck(['--register-only'])` and `evaluateEvidence` exports were exercised against that fresh audit JSON, with audit status 1, the existing register and HIGH threshold. The adapter process returned exit 1:

```text
PRODUCTION_AUDIT_EVALUATION {"pass":false,"rule":"FINDING_ABOVE_THRESHOLD","detail":"pnpm-audit:GHSA-w3gc-668g-rf8f"}
supply-chain-exceptions: FAIL FINDING_ABOVE_THRESHOLD pnpm-audit:GHSA-w3gc-668g-rf8f
GATE_ADAPTER_EXIT_CODE=1
```

This is a real production-audit/evaluator failure, not a claim that all of gate [77] or CI ran. No synthetic advisory report was substituted. The first CLI attempt to use `/dev/stdin` as the report returned `supply-chain-exceptions: FAIL SCANNER_ERROR pnpm-audit`; a synchronous fd-0 adapter attempt returned `Error: EAGAIN: resource temporarily unavailable, read`. Passing the real captured JSON as an argument to the same exported adapter/evaluator avoided that local stdin transport failure without changing source or writing an extra evidence file. The full selftest and CI battery were not run for this documentation-only task.

## Batch 58 reconciliation

`git show 31e7bc674e -- package.json backend/package.json apps/portal/package.json pnpm-workspace.yaml` (exit 0) shows `websocket-driver` 0.8.1 → 0.8.3 and `dompurify` 3.4.17 → 3.5.1 in the security overrides, plus the portal's older direct DOMPurify pin → 3.5.1. The commit also raises backend js-yaml 3.15.1 → 3.15.2 and 4.3.1 → 4.3.2. The batch is merged by `f6c382cbaa` (#857).

For this particular OSV baseline, those changes close rows 4, 5, 22, 23 and 24: DOMPurify `GHSA-hrxw-jjj6-2g2j`, `GHSA-qm7q-q8h9-jg8q`, and websocket-driver `GHSA-j7r2-xppq-m353`, `GHSA-mxfr-rg9v-vp3c`, `GHSA-pgmr-8h6h-x8vv`. Their baseline scores classify four as HIGH and one as MODERATE. The task's/batch message's “three HIGH advisories” is not a count of the closed OSV rows; js-yaml is not in this 27-row OSV table. Do not arbitrarily close only three rows or claim that cross-spawn/ws/zod was fixed by batch 58.

## Row-by-row reconciliation (all 27 baseline rows)

Legend:

- P = current `pnpm-lock.yaml`; B = current `backend/package-lock.json`; “absent” means no copy in B. Versions in this column are reads of the locks, not manifest ranges.
- R = production-dependency graph (not proof of exploitable application reachability); D = dev/build/test/CI-only graph.
- BLOCK = emitted and HIGH, verified to fail; BELOW = emitted but below HIGH; DEV = affected version excluded by `--prod`; FIXED = old affected version gone. For glob, a GHSA ID can appear on runtime 7.2.3 while its separate 10/13 version rows remain DEV.
- Each open row has a proposed change. “E” and “F” refer to the ordered fix batch below; major changes are candidates requiring consumer proofs, not tested compatibility claims.
- PR coverage `No/No` = neither #849 nor #859 adds this fix. `Old/Retains` = #849's older npm snapshot still has the affected version; #859 retains dev's already-fixed version, not a new fix contributed by that PR.

| Row | Advisory | CVSS | Baseline package@version | Fixed version in baseline | Current resolution P / B | State and class | Gate [77] | Smallest proposed change | PR #849 / #859 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | GHSA-5pm8-86m8-9m6r | 5.3 | basic-ftp@6.2.1 | 6.2.4 | 6.2.1 / absent | OPEN; D | DEV | Exact existing 6.x override → 6.2.4; see B | No/No |
| 2 | GHSA-r4jh-29pc-gfqr | 5.9 | basic-ftp@6.2.1 | 6.2.3 | 6.2.1 / absent | OPEN; D | DEV | Same 6.2.4 pin fixes both FTP rows | No/No |
| 3 | GHSA-w3gc-668g-rf8f | 8.1 | cross-spawn@7.1.0 | 7.1.1 | 7.1.0 / 7.1.0 | OPEN; R + D | BLOCK | Exact cross-spawn override → 7.1.1; see A | No/No |
| 4 | GHSA-hrxw-jjj6-2g2j | 7.6 | dompurify@3.4.17 | 3.5.0 | 3.5.1 / 3.5.1 | FIXED; R | FIXED | None; retain batch 58 pin | Old/Retains |
| 5 | GHSA-qm7q-q8h9-jg8q | 6.1 | dompurify@3.4.17 | 3.4.18 | 3.5.1 / 3.5.1 | FIXED; R | FIXED | None; retain batch 58 pin | Old/Retains |
| 6 | GHSA-7pqw-9j4j-h8q3 | 8.1 | extract-zip@2.0.1 | -- | 2.0.1 / absent | OPEN; D | DEV | No published patched version; remove this edge via LHCI/browser-parent upgrade F | No/No |
| 7 | GHSA-jmr9-qjv8-65gv | 8.6 | extract-zip@2.0.1 | -- | 2.0.1 / absent | OPEN; D | DEV | Same parent upgrade/removal F; do not invent extract-zip 2.0.2 | No/No |
| 8 | GHSA-474x-hrwr-fgx4 | 3.7 | fast-xml-parser@5.11.2 | 5.12.0 | 5.11.2 / 5.11.2 | OPEN; R, optional Firebase dependency | BELOW | Exact transitive 5.12.1 pin fixes both XML rows; see C | No/No |
| 9 | GHSA-7cfw-w2rf-f3jc | 5.3 | fast-xml-parser@5.11.2 | 5.12.1 | 5.11.2 / 5.11.2 | OPEN; R, optional Firebase dependency | BELOW | Same 5.12.1 pin | No/No |
| 10 | GHSA-3g3m-2fjr-6pw4 | 6.3 | glob@10.5.0 | 13.0.7 | 10.5.0 / 10.5.0 | OPEN; D | DEV | Upgrade coverage/test-exclude parent to a compatible graph resolving glob 14.0.6; 13.0.7 fixes only this ID, not row 11; see E | No/No |
| 11 | GHSA-c6wh-w8c3-cv3g | 6.3 | glob@10.5.0 | 14.0.6 | 10.5.0 / 10.5.0 | OPEN; D | DEV; ID seen on row 15 | Same compatible parent upgrade/removal E to eliminate 10.5.0 | No/No |
| 12 | GHSA-3g3m-2fjr-6pw4 | 6.3 | glob@13.0.6 | 13.0.7 | 13.0.6 / 13.0.6 | OPEN; D | DEV | Direct portal glob → 14.0.6 plus Nest/Jest parent-compatible update E; 13.0.7 alone leaves rows 13–14 | No/No |
| 13 | GHSA-c6wh-w8c3-cv3g | 6.3 | glob@13.0.6 | 14.0.6 | 13.0.6 / 13.0.6 | OPEN; D | DEV; ID seen on row 15 | Same 14.0.6 consumer-reviewed update E | No/No |
| 14 | GHSA-qxr8-q827-836c | 6.3 | glob@13.0.6 | 14.0.6 | 13.0.6 / 13.0.6 | OPEN; D | DEV | Same 14.0.6 consumer-reviewed update E | No/No |
| 15 | GHSA-c6wh-w8c3-cv3g | 6.3 | glob@7.2.3 | 14.0.6 | 7.2.3 / 7.2.3 | OPEN; R + D | BELOW | Remove/replace legacy glob7 edge via compatible archiver-utils/rimraf parent changes E; never globally force glob14 into callback consumers | No/No |
| 16 | GHSA-6jcc-5g8w-32mx | 5.9 | i18next@25.10.10 | 26.3.4 | 25.10.10 / absent | OPEN; R | BELOW | Direct portal i18next → 26.3.4 with locale/React integration tests; see D | No/No |
| 17 | GHSA-c859-jr93-m5j4 | 5.4 | minimatch@10.2.6 | 11.0.8 | 10.2.6 / 10.2.6 | OPEN; D | DEV | Consumer-reviewed, selector-scoped 11.0.8 resolution or parent upgrade E; retain unaffected 3.x/5.x consumers | No/No |
| 18 | GHSA-g3hv-75wg-m249 | 6.9 | minimatch@10.2.6 | 11.0.1 | 10.2.6 / 10.2.6 | OPEN; D | DEV | Same 11.0.8 target fixes both minimatch IDs | No/No |
| 19 | GHSA-c859-jr93-m5j4 | 5.4 | minimatch@9.0.9 | 11.0.8 | 9.0.9 / 9.0.9 | OPEN; D | DEV | Upgrade @swc/cli/coverage parents or scoped compatible resolution to 11.0.8; see E | No/No |
| 20 | GHSA-g3hv-75wg-m249 | 6.9 | minimatch@9.0.9 | 11.0.1 | 9.0.9 / 9.0.9 | OPEN; D | DEV | Same 11.0.8 target | No/No |
| 21 | GHSA-6jpm-p5cq-9q44 | 5.3 | terser@5.51.2 | 5.51.3 | 5.51.2 / 5.51.2 | OPEN; D | DEV | Exact transitive terser → 5.51.3; see B | No/No |
| 22 | GHSA-j7r2-xppq-m353 | 7.5 | websocket-driver@0.8.1 | 0.8.2 | 0.8.3 / 0.8.3 | FIXED; R | FIXED | None; retain batch 58 pin | Old/Retains |
| 23 | GHSA-mxfr-rg9v-vp3c | 7.5 | websocket-driver@0.8.1 | 0.8.3 | 0.8.3 / 0.8.3 | FIXED; R | FIXED | None; retain batch 58 pin | Old/Retains |
| 24 | GHSA-pgmr-8h6h-x8vv | 7.5 | websocket-driver@0.8.1 | 0.8.3 | 0.8.3 / 0.8.3 | FIXED; R | FIXED | None; retain batch 58 pin | Old/Retains |
| 25 | GHSA-37g9-w4hg-h9qr | 7.5 | ws@7.5.13 | 7.5.14 | 7.5.13 / absent | OPEN; D | DEV | Existing ws@^7.0.0 exact pin → 7.5.14; see B | No/No |
| 26 | GHSA-37g9-w4hg-h9qr | 7.5 | ws@8.21.3 | 8.23.0 | 8.21.3 / absent | OPEN; D | DEV | Existing ws@^8.0.0 exact pin → 8.23.0; see B | No/No |
| 27 | GHSA-mrhx-c7xc-m3w5 | 8.2 | zod@3.25.76 | 4.6.6 | 3.25.76 / absent (B has 4.6.7) | OPEN; D | DEV | Remove zod3 path via compatible LHCI/Puppeteer/chromium-bidi parent upgrade F; do not blanket-force Zod4 into a Zod3 consumer | No/No |

### Lockfile and classification trace

Package definitions: `pnpm-lock.yaml:4866` (basic-ftp), `:5324` (cross-spawn), `:5622` (DOMPurify), `:5985` (extract-zip), `:6054` (fast-xml-parser), `:6359-6368` (glob), `:6563` (i18next), `:7515-7526` (minimatch), `:9152` (terser), `:9721` (websocket-driver), `:9813-9825` (ws), `:9927-9930` (Zod).

Backend package locations include `backend/package-lock.json:11028` (cross-spawn), `:11551` (DOMPurify), `:12644` (XML), `:9606,13548,18915,20252,21957` (glob copies), `:6078,7107,8372,13609,20291,20314` (affected minimatch copies), `:20039` (terser), `:21500` (websocket-driver), `:21978` (Zod4). Nested npm locations were included; top-level-only reads would miss versions.

Manifest boundaries: root `package.json:27-35` lists LHCI as dev tooling; portal `apps/portal/package.json:46-97,98-129` separates runtime i18next/Zod/DOMPurify/ExcelJS from glob/Vite/jsdom tooling; backend `backend/package.json:34-119` declares Prisma and Firebase as production dependencies. Marketing `apps/marketing/package.json:19-39` has no direct affected runtime dependency.

A read-only traversal of lockfile importer dependencies and snapshots found these paths (including optional dependencies):

- basic-ftp: root dev `@lhci/cli > proxy-agent > pac-proxy-agent > get-uri > basic-ftp`.
- extract-zip: root dev `@lhci/cli > lighthouse > puppeteer-core > @puppeteer/browsers > extract-zip`.
- Zod3: root dev `@lhci/cli > lighthouse > puppeteer-core > chromium-bidi > zod@3.25.76`. Portal and backend production graphs already use Zod 4.6.7; that does not remove the dev copy.
- cross-spawn: backend production `prisma > @prisma/dev > foreground-child > cross-spawn`, portal production-declared `eslint-plugin-jsx-a11y > eslint > cross-spawn`, plus conventional lint/test dev paths. Calling it wholly build-only would misdescribe the manifests; Windows-specific exploit conditions do not change its gate severity.
- fast-xml-parser: backend production/optional `firebase-admin > @google-cloud/storage > fast-xml-parser`.
- glob7: portal/backend production `exceljs > archiver > archiver-utils > glob@7.2.3`, plus root dev `chrome-launcher > rimraf > glob7`. Glob10 is coverage tooling (`ts-jest > @jest/transform > babel-plugin-istanbul > test-exclude`); glob13 is portal dev plus Nest/Jest tooling.
- minimatch10/9: dev glob13, TypeScript ESLint, Stryker, SWC and coverage consumers. The separately resolved minimatch 3.1.5/5.1.9 production copies are not affected by these two advisories (their affected ranges start at 7.4.0 and 7.0.0 respectively).
- terser: portal dev `vite > terser`; backend dev `@nestjs/cli > webpack > terser-webpack-plugin > terser`.
- ws7/ws8: root dev Lighthouse/Puppeteer, and portal dev jsdom for ws8; no ws package in the backend npm lock. websocket-driver is a different package, via Firebase/faye-websocket.

These are installed-graph classifications, not a claim that an attacker can reach each library in deployed code. Build-only vulnerabilities still affect developer/CI trust and artifact safety.

## Dependabot checks (read-only; no fetch, merge or push)

`gh pr view 849 --repo MILTONADINA/BrightPath --json number,state,headRefName,headRefOid,title,baseRefName` and the corresponding command for 859 returned exit 0 at `2026-12-07T07:15:45Z`:

- #849 OPEN → dev, head `dependabot/pub/apps/flutter/dev/multi-ce7ec0663e`, SHA `0846a123bcc86732890131fe0a4b283cb0d2a9f0`.
- #859 OPEN → dev, head `dependabot/npm_and_yarn/dev/production-dependencies-e43bf9f604`, SHA `eb0cb77aebc7331fe1723791d46ba622785426f5`.

Both matching remote-tracking refs were already fetched. `git log origin/dev..origin/<branch> --oneline` and `git rev-parse origin/<branch>` returned exit 0 for both and matched those head SHAs. Each range contains one Dependabot commit. Additional read-only `git diff-tree`/`git show <ref>:<manifest-or-lock>` inspection established:

- #849 changes only `apps/flutter/pubspec.yaml` and `apps/flutter/pubspec.lock`; it carries none of the remaining npm fixes. Its fetched tip predates batch 58: `git merge-base --is-ancestor 31e7bc674e origin/dependabot/pub/apps/flutter/dev/multi-ce7ec0663e` returns 1, and a direct read of its pnpm lock still shows DOMPurify 3.4.17/websocket-driver 0.8.1. This is stale ancestry, not an npm-changing commit in that Flutter PR; do not replace current dev's lock wholesale with its older snapshot.
- #859 changes six workspace manifests/lock inputs: marketing, portal, backend, root and shared manifests plus `pnpm-lock.yaml`. All affected package/version resolutions in its pnpm lock are the same as current dev, including cross-spawn 7.1.0, glob 7/10/13, minimatch 9/10, i18next 25.10.10, ws 7.5.13/8.21.3, extract-zip 2.0.1 and Zod3 3.25.76. Its backend npm lock is unchanged and still has the corresponding current backend versions. It retains DOMPurify 3.5.1/websocket-driver 0.8.3; these are inherited fixes, not closure of any still-open row.

## Proposed fix batch — ordered, not implemented

The six slices below cover every open row. Published version metadata was read from `https://registry.npmjs.org/<package>/<version>` in this session. Patch availability is not compatibility verification. Keep HIGH as the existing gate threshold; add no exceptions, mutes or ratchet reductions. Update root `package.json` pnpm overrides and `pnpm-workspace.yaml` together, plus applicable backend overrides and both npm/pnpm locks. Preserve the existing unaffected major-specific pins and regenerate locks with the repository's pinned managers.

1. A — unblock the existing production gate (row 3). Change the exact `cross-spawn` 7.1.0 pin to 7.1.1 in root/workspace/backend override sources. This is a same-major patch. Re-run production audit, the real report-file gate CLI and relevant Prisma/spawn consumer checks; Windows argument-escaping coverage matters even though this host is macOS. Do not count the previous 7.1.0 security pin as protection from this newer advisory.
2. B — low-disruption tooling patches (rows 1–2, 21, 25–26). Raise the existing basic-ftp override target to 6.2.4 and ensure its selector actually covers the resolved path; current `get-uri@6.0.5` declares `basic-ftp ^5.0.2`, while the committed graph already forces 6.2.1. Do not pretend this is a normal in-range get-uri upgrade. Prefer a reviewed parent-compatible resolution; no new major jump is needed beyond the existing override. Pin terser 5.51.3, and move existing ws7/ws8 targets to 7.5.14/8.23.0 without merging the two majors. Smoke proxy/Lighthouse, Vite sourcemap output, webpack and jsdom consumers. All these specific copies are D, not backend runtime packages.
3. C — runtime XML patch (rows 8–9). Resolve fast-xml-parser 5.12.1 through a scoped/exact override or parent refresh, including backend npm's optional Firebase/Google Storage path. 5.12.0 closes only the LOW row. Registry metadata lists both current 5.11.2 and proposed 5.12.1 as module packages; still exercise the real Firebase consumer and XML validation, not merely a semver comparison.
4. D — runtime localization update (row 16). Directly bump portal i18next to 26.3.4 (published fix; major 25 → 26). Check react-i18next peers, typed resource loading, merges/interpolation, RTL/fallback languages and existing locale tests. Do not claim an override to an arbitrary 25.x release fixes this advisory: the fetched advisory names 26.3.4.
5. E — isolate glob/minimatch compatibility work (rows 10–15, 17–20). Direct portal glob can target 14.0.6; update Nest/Jest/coverage consumers or use narrowly reviewed overrides so glob10/13 disappear. Target minimatch 11.0.8 for affected 9/10 consumers; 11.0.1 is insufficient for the escape advisory. Glob 13.0.7 is insufficient for the ignore/brace advisories. Never globally replace glob7 with glob14 or minimatch3/5 with minimatch11: legacy callback/callable contracts must survive. For runtime `exceljs > archiver > archiver-utils > glob7`, the smallest safe category is removal/replacement of the legacy dependency edge through a compatible parent change, not an unproved global override. A specific drop-in parent version is not established: even registry-latest archiver-utils 5.0.2 still declares glob ^10.0.0, so a generic “upgrade latest archiver-utils” is not evidence of closure. This slice needs an upstream-compatible parent release or a reviewed compatibility-preserving replacement/backport, with XLSX/archive, callback, ignore/root-brace and abort/brace-limit tests. Keep `INV-STRUCT-007` and gate [7c] consumer assertions; its minimatch smoke currently names 9.0.9/10.2.6 and must deliberately track reviewed replacements without deleting coverage or lowering a floor. No assertion is changed here.
6. F — remove unpatched extraction and Zod3 via the browser-tool parent (rows 6–7, 27). `extract-zip` registry-latest is still 2.0.1 and neither OSV advisory supplies a fixed release; an extract-zip patch bump cannot be specified honestly. Candidate direct parent bump: root dev `@lhci/cli` 0.15.1 → 0.16.1, whose metadata pins Lighthouse 13.6.0 and admits Puppeteer Core ^25.16.0. Exact candidate Puppeteer 25.16.0 uses `@puppeteer/browsers` 3.2.6 (no extract-zip dependency; metadata lists modern-tar ^0.8.6) and `chromium-bidi` 157.0.8090-0 (Zod ^4.6.5). Bind the resulting Zod resolution to at least 4.6.6, e.g. the already-existing 4.6.7, and ws8 to 8.23.0 from B. This removes the vulnerable paths without forcing Zod4 into current chromium-bidi 14.0.0, which declares ^3.24.1. LHCI/Lighthouse now require Node >=22.19; performance CI uses 24.21.0 (`.github/workflows/performance.yml:51`), but root's declared Node >=20 and other tooling environments must be reviewed before adoption. Do not lower performance gates or simply delete LHCI to make the advisories vanish. Exercise the actual performance/LHCI command and verify browser resolution/install and all three old tuples are absent. This candidate is metadata-supported, not an install/build result from this triage.

Acceptance for the future implementation batch: refreshed OSV on all three explicit locks, production and all-dependency audits with their raw statuses, gates [7]/[7c]/[77]/[78] with real report files and selftests, manifest/lock consistency, and targeted consumer tests/builds. Cap Jest/Vitest at `--maxWorkers=3` and Playwright at `--workers=2`; the full backend canonical battery remains the canonical runner's job. All still-open tuples must be absent or independently re-triaged with evidence; a passing production gate alone cannot close F01.

Remaining decisions belong to that implementation batch: select the compatibility-preserving legacy glob7 parent replacement; validate the LHCI/Node support transition and i18next major upgrade. This document does not approve those product/toolchain changes or alter tracker F01.

## Documentation verification

A read-only `python3 -c` source/table validator returned exit 0. It compared the table in order against all original advisory IDs, scores, package versions and fixed-version fields; checked current pnpm package keys and every relevant nested backend npm package location; verified old fixed versions are absent; required a proposed fix and PR disposition for each open row; and checked the six ordered fix slices and gate-category totals. Actual output:

```text
F01_TABLE_VERIFIED rows=27 fixed=5 open=22 blocking=1 below=4 dev_excluded=17 actions=6
```

This is a documentation consistency check, not a dependency-remediation or CI PASS. The scanner and production advisory evaluator still return findings/failure as recorded above.
