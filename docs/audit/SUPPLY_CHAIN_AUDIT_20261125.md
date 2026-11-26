# Supply-Chain Audit — 2026-11-25

Scope: P6 supply-chain review of the BrightPath repository at commit
`9a386a125e` (branch `chore/w-supply-20261125`). Read-only audit: no source,
manifest, lockfile or migration was modified. The only file written is this
report.

Every finding below is bound to a command that was executed in this session and
to the raw output line that proves it.

---

## 1. Scanner runs (exact commands and summarized output)

### 1.1 Workspace (pnpm) production audit

Command:

```
pnpm audit --prod --json
```

Exit status `1` (pnpm reports advisories with exit 1; the JSON report is
complete and well formed).

Summary — severity and package:

| Severity | Count | Package | Installed | Patched in | Advisory |
|---|---|---|---|---|---|
| CRITICAL | 0 | — | — | — | — |
| HIGH | 0 | — | — | — | — |
| MODERATE | 7 | `next` | 16.4.1 | >=16.4.5 | GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8, GHSA-7qx7-33qx-rqx2, GHSA-f3mh-rxg3-f5g2, GHSA-pc58-hwjq-p385, GHSA-rhh4-g77r-r9qj, GHSA-vvgp-ww4w-46vf |
| MODERATE | 1 | `i18next` | 25.10.10 | >=26.3.4 | GHSA-6jcc-5g8w-32mx (CVE-2026-63402) |
| LOW | 1 | `fast-xml-parser` | 5.11.2 | >=5.12.0 | GHSA-474x-hrwr-fgx4 (CVE-2026-126066) |
| INFO | 0 | — | — | — | — |

Dependency population: 1043 production dependencies, 0 muted advisories.
All seven `next` advisories and the `i18next` advisory resolve through
`apps/marketing` / `apps/portal`; `fast-xml-parser` resolves through
`backend > firebase-admin > @google-cloud/storage`.

Evidence lines:

```
pnpm audit --prod --json: info=0 low=1 moderate=8 high=0 critical=0 deps=1043 advisories=9
  LOW | 1246029 | fast-xml-parser | installed=5.11.2 | patched=>=5.12.0
  MODERATE | 1247486 | next | installed=16.4.1 | patched=>=16.4.5
  MODERATE | 1250194 | i18next | installed=25.10.10 | patched=>=26.3.4
muted: []
```

### 1.2 Backend (npm) production audit

The backend has its own committed lockfile (`backend/package-lock.json`,
`lockfileVersion: 3`), so it is audited separately.

Command:

```
cd backend && npm audit --omit=dev --json
```

Exit status `1`.

Summary — severity and package:

| Severity | Count | Package | Installed | Range | Patched in | Advisory |
|---|---|---|---|---|---|---|
| CRITICAL | 0 | — | — | — | — | — |
| HIGH | 1 | `follow-redirects` | 1.16.1 | 1.16.0 - 1.16.1 | 1.16.2 | GHSA-mrwp-f3q8-3g9p (CVE-2026-116689) |
| HIGH | 1 | `mysql2` | 3.15.3 | <=3.23.0 | 3.22.0 (auth-plugin) / 3.23.1 (zlib) | GHSA-3f6p-5ww8-9rcr, GHSA-rgwj-5xj2-c3m3 |
| MODERATE | 1 | `prisma` | 7.10.0 | 6.20.0-dev.1 - 7.10.0 \|\| 7.11.0-dev.1 - 8.1.0-dev.6 | via `mysql2` | (effect of `mysql2`) |
| LOW | 1 | `fast-xml-parser` | 5.11.2 | <=5.11.2 | >=5.12.0 | GHSA-474x-hrwr-fgx4 |
| INFO | 0 | — | — | — | — | — |

Dependency population: 698 production, 158 optional, 16 peer (1484 total).

Evidence lines:

```
npm audit --omit=dev --json (backend): info=0 low=1 moderate=1 high=2 critical=0 total=4
  HIGH | follow-redirects | range=1.16.0 - 1.16.1 | direct=False | fixAvailable=True | nodes=['node_modules/follow-redirects']
      -> GHSA via source 1244003 | https://github.com/advisories/GHSA-mrwp-f3q8-3g9p | patched >= >=1.16.0 <=1.16.1
  HIGH | mysql2 | range=<=3.23.0 | direct=False | fixAvailable=True | nodes=['node_modules/mysql2']
      -> GHSA via source 1153173 | https://github.com/advisories/GHSA-3f6p-5ww8-9rcr | patched >= <3.22.0
      -> GHSA via source 1158532 | https://github.com/advisories/GHSA-rgwj-5xj2-c3m3 | patched >= <=3.23.0
  MODERATE | prisma | range=6.20.0-dev.1 - 7.10.0 || 7.11.0-dev.1 - 8.1.0-dev.6 | direct=True | fixAvailable=True | nodes=['node_modules/prisma']
      -> via mysql2
  LOW | fast-xml-parser | range=<=5.11.2 | direct=False | fixAvailable=True | nodes=['node_modules/fast-xml-parser']
      -> GHSA via source 1246029 | https://github.com/advisories/GHSA-474x-hrwr-fgx4 | patched >= <=5.11.2
```

### 1.3 Flutter (pub) outdated scan — direct dependencies only

Command:

```
cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true dart pub outdated --json
```

Exit status `0`. The default `--json` output reports only packages that have a
newer version; a second run with `--show-all` was used to enumerate the
complete direct-dependency set (34 direct entries, including the two SDK
packages and the local path package `brightpath_mobile_api`).

Direct dependencies: 34 total, 18 with a newer available version.
**Zero** packages are flagged `isCurrentAffectedByAdvisory`, `isDiscontinued`
or `isCurrentRetracted` — i.e. `dart pub outdated` reports no known advisory
against any currently pinned Dart/Flutter dependency.

Outdated direct dependencies (current -> resolvable/upgradable):

| Package | Current | Resolvable | Upgradable | Latest |
|---|---|---|---|---|
| connectivity_plus | 7.3.1 | 7.3.2 | 7.3.1 | 7.3.2 |
| crypto | 3.0.7 | 3.0.8 | 3.0.8 | 3.0.8 |
| cupertino_icons | 1.0.9 | 2.0.0 | 1.0.9 | 2.0.0 |
| dio | 5.11.0 | 5.11.1 | 5.11.1 | 5.11.1 |
| drift | 2.34.3 | 2.35.4 | 2.34.4 | 2.35.4 |
| firebase_core | 4.12.1 | 5.2.0 | 4.15.2 | 5.2.0 |
| firebase_messaging | 16.4.3 | 17.1.0 | 16.7.1 | 17.1.0 |
| flutter_local_notifications | 21.0.0 | 23.0.4 | 21.0.0 | 23.0.4 |
| flutter_riverpod | 3.3.2 | 3.5.0 | 3.3.2 | 3.5.0 |
| flutter_secure_storage | 10.3.1 | 11.2.0 | 10.3.4 | 11.2.0 |
| go_router | 17.3.0 | 18.1.4 | 17.5.0 | 18.1.4 |
| mime | 2.0.0 | 2.1.0 | 2.1.0 | 2.1.0 |
| open_filex | 4.7.0 | 5.0.0 | 4.7.0 | 5.0.0 |
| package_info_plus | 8.3.1 | 10.2.2 | 8.3.1 | 10.2.2 |
| riverpod_annotation | 4.0.3 | 4.0.8 | 4.0.3 | 4.0.8 |
| sqlite3 | 3.5.0 | 3.9.2 | 3.9.2 | 3.9.2 |
| timezone | 0.11.1 | 0.11.2 | 0.11.2 | 0.11.2 |
| workmanager | 0.9.0+3 | 0.10.10 | 0.9.3 | 0.10.10 |

Evidence lines:

```
direct deps: 34 outdated: 18
advisory-flagged: 0 discontinued: 0 retracted: 0
```

---

## 2. Lockfile commit and pin status

### 2.1 Committed lockfiles

| Lockfile | Tracked in git | Pinned | Integrity hashes |
|---|---|---|---|
| `pnpm-lock.yaml` (root workspace) | yes | yes — `lockfileVersion: '9.0'`, every resolution carries a `sha512` integrity hash | 1985 / 1985 resolutions have `integrity:` |
| `backend/package-lock.json` | yes | yes — `lockfileVersion: 3` | 1484 / 1485 entries have `integrity:` (the single entry without one is the root package record) |
| `apps/flutter/pubspec.lock` | yes | yes — 202 `sha256:` content hashes | yes |
| `packages/dart-sdk/mobile/pubspec.lock` | yes | yes — 67 `sha256:` content hashes | yes |
| `apps/flutter/ios/Podfile.lock` | yes | yes (CocoaPods lock) | n/a |
| `packages/dart-sdk/pubspec.lock` | **no** | n/a — `packages/dart-sdk/.gitignore` excludes `pubspec.lock` (library package) | n/a |

Evidence lines:

```
== tracked lockfiles ==
apps/flutter/ios/Podfile.lock
apps/flutter/pubspec.lock
backend/package-lock.json
packages/dart-sdk/mobile/pubspec.lock
pnpm-lock.yaml
```

```
packages/dart-sdk/.gitignore: pubspec.lock
```

### 2.2 Lockfile-drift posture

- The pnpm workspace is pinned by `packageManager: pnpm@9.15.4` and every CI
  workflow installs with `pnpm install --frozen-lockfile`. A local
  `pnpm install --frozen-lockfile --lockfile-only --ignore-scripts` run exits 0
  and leaves the tree clean, so the committed lockfile matches the manifests.
- `backend/` is a separate npm tree installed with `npm ci` in CI
  (`.github/workflows/security.yml:57`, `backend/vercel.json:3`), so
  `backend/package-lock.json` is the authority for the deployed backend
  artifact. A CI-equivalent `npm ci --omit=dev` in a scratch directory
  reproduces the audited versions exactly.
- Both committed Dart lockfiles are in sync with their manifests: a scratch
  `dart pub get --enforce-lockfile` in `apps/flutter` and in
  `packages/dart-sdk/mobile` exits 0 and reproduces the committed lockfiles
  byte-for-byte.

Evidence lines:

```
Scope: all 5 workspace projects
Done in 207ms
```

```
pub_get_enforce_exit=0
IDENTICAL: apps/flutter/pubspec.lock matches the committed lockfile after --enforce-lockfile pub get
```

```
pub_get_enforce_exit=0
IDENTICAL: packages/dart-sdk/mobile/pubspec.lock matches the committed lockfile after --enforce-lockfile pub get
```

```
npm_ci_exit=0
added 786 packages in 7s
follow-redirects -> 1.16.1
mysql2 -> 3.15.3
fast-xml-parser -> 5.11.2
@google-cloud/storage -> 7.22.0
axios -> 1.20.0
prisma -> 7.10.0
```

### 2.3 Lockfile hygiene observations (no HIGH/CRITICAL advisory attached)

- **Two independent JavaScript lockfiles coexist.** The root workspace is
  pnpm; `backend/` is npm with its own `package-lock.json`. The root
  `.gitignore:109` ignores `package-lock.json` globally, so a root-level npm
  lockfile can never be committed and the backend lock is the only npm
  authority. This is intentional and consistent, but it means the two
  dependency graphs resolve independently — see finding F-01.
- **The security-override sets are byte-identical across the three manifests**
  that can hold them (`package.json` `pnpm.overrides`, `pnpm-workspace.yaml`
  `overrides`, `backend/package.json` `overrides`). Gate [7] and
  `scripts/check-override-consistency.mjs` both pass, so no override has
  drifted and no pin is open-ended.

Evidence lines:

```
override-consistency: PASS overrides=102
```

```
package.json overrides: 67  pnpm-workspace.yaml overrides: 67  pnpm-lock.yaml overrides: 67
in lock but NOT in package.json: []
value differs lock vs package.json: {}
```

---

## 3. HIGH / CRITICAL advisories — reachability and minimal upgrade

There are **two HIGH** advisories (both in the backend npm tree) and **zero**
CRITICAL advisories in any scanned tree.

### F-01 — `follow-redirects` 1.16.1 — HIGH — GHSA-mrwp-f3q8-3g9p (CVE-2026-116689)

- **Package / installed version:** `follow-redirects` 1.16.1
  (`backend/package-lock.json`, `node_modules/follow-redirects`).
- **Fixed version:** 1.16.2.
- **Dependency path:** `axios@1.20.0` → `follow-redirects@^1.16.0`. `axios`
  is a direct production dependency of the backend and is also reached through
  `@nestjs/axios` and `africastalking`.
- **Nature:** `follow-redirects` 1.16.0/1.16.1 validate the documented
  `sensitiveHeaders` option with `value instanceof Array`, so an array
  created in another JavaScript realm is silently replaced with an empty list
  and a caller-declared custom credential header can follow a cross-origin
  redirect. The fix replaces the realm-sensitive check with `Array.isArray`.
- **Reachable from production code?** **Not reachable via the vulnerable
  path.** Three independent reasons, each verified:
  1. No caller anywhere in the repository sets the `sensitiveHeaders` option.
     The advisory requires a caller to declare a custom credential header in
     that option; without it there is no custom credential to leak.
  2. Axios 1.20.0 itself normalizes the option before it reaches
     `follow-redirects`, and the upstream advisory explicitly states that
     "Exact Axios 1.20.0 with follow-redirects 1.16.1 did not reproduce
     because Axios normalized the array; this report does not claim that Axios
     is affected." The installed axios build confirms it validates with
     `utils.isArray` (which is `Array.isArray`) and passes a plain array.
  3. Even without the option, the built-in `Authorization`,
     `Proxy-Authorization` and `Cookie` protections remain effective, and the
     axios build additionally restores HTTP Basic credentials only on
     same-origin redirects.
  The affected code path therefore does not exist in this repository. The
  vulnerable version is still *installed* and *shipped* in the backend
  production image, so the exposure is latent rather than active: any future
  caller that passes a cross-realm `sensitiveHeaders` array would be
  exploitable.
- **Minimal upgrade:** pin `follow-redirects` to `1.16.2` in
  `backend/package.json` `overrides` (mirrored in `package.json`
  `pnpm.overrides` and `pnpm-workspace.yaml` `overrides`, which must stay
  byte-identical), then regenerate `backend/package-lock.json`. 1.16.2 is a
  two-line patch of the same `index.js` with no dependency and no API change:
  `isArray(options.sensitiveHeaders)` becomes
  `Array.isArray(options.sensitiveHeaders)` and the local `isArray` helper is
  deleted. `axios@1.20.0` already declares `follow-redirects: ^1.16.0`, so
  1.16.2 satisfies the declared range and needs no axios change.
  Note that the pnpm workspace already resolves `follow-redirects` to 1.16.2
  via the `follow-redirects@^1.0.0: 1.16.2` override — the backend npm tree
  is the only place still on 1.16.1.

Evidence lines:

```
  node_modules/axios [dependencies] -> follow-redirects@^1.16.0
```

```
backend lock axios->follow-redirects: ^1.16.0
backend lock follow-redirects version: 1.16.1
```

```
--- E-A: no sensitiveHeaders caller in repo source ---
       0
```

```
diff follow-redirects-1.16.1/package/index.js follow-redirects-1.16.2/package/index.js
314c314
<   if (!isArray(options.sensitiveHeaders)) {
---
>   if (!Array.isArray(options.sensitiveHeaders)) {
690,693d689
< }
< 
< function isArray(value) {
<   return value instanceof Array;
```

```
Exact Axios 1.20.0 with follow-redirects 1.16.1 did not reproduce because Axios normalized the array; this report does not claim that Axios is affected.
```

```
const { isArray } = Array;
```

```
1.16.1 deps: None engines: {'node': '>=4.0'}
1.16.2 deps: None engines: {'node': '>=4.0'}
version delta only: 1.16.1 -> 1.16.2
```

### F-02 — `mysql2` 3.15.3 — HIGH — GHSA-3f6p-5ww8-9rcr + GHSA-rgwj-5xj2-c3m3

- **Package / installed version:** `mysql2` 3.15.3 (backend
  `package-lock.json`); the pnpm workspace resolves `mysql2` to 3.23.1.
- **Fixed version:** 3.22.0 for the HIGH auth-plugin advisory
  (GHSA-3f6p-5ww8-9rcr, `mysql_clear_password` auth-plugin downgrade leaks
  plaintext credentials); 3.23.1 for the MODERATE zlib decompression-bomb
  advisory (GHSA-rgwj-5xj2-c3m3, `range: <= 3.23.0`).
- **Dependency path:** `prisma@7.10.0` → `mysql2@3.15.3` (exact pin in
  `prisma`'s own `dependencies`). `prisma` is a **direct production
  dependency** of the backend (`backend/package.json` line 74), so
  `mysql2` is installed in the production image.
- **Reachable from production code?** **No.** BrightPath's only database is
  PostgreSQL: `backend/prisma/schema.prisma` declares
  `datasource db { provider = "postgresql" }`, there is no MySQL datasource,
  no `mysql` string in backend source outside a URL-scheme regex, and the
  `mysql2` module is never imported by application code. `mysql2` is pulled in
  only as a Prisma CLI / Prisma Studio dependency and is used by Prisma's
  dynamic `await import("mysql2/promise")` on the Studio MySQL executor path,
  which BrightPath never opens (and the studio adapter module is imported by
  the Prisma CLI bundle, not by the `@prisma/client` runtime). Verified
  against a CI-equivalent production install: `@prisma/client` loads **zero**
  `mysql2` modules into the require cache.
- **Minimal upgrade:** add `mysql2` to `backend/package.json` `overrides`
  pinned to `3.23.1` (one pin clears both the HIGH and the MODERATE advisory,
  and matches what the pnpm workspace already resolves to), then regenerate
  `backend/package-lock.json`. Prisma's own pin is the exact string `3.15.3`,
  so an override is required — a plain `npm update` cannot move it. The
  override must also be mirrored byte-identically into `package.json`
  `pnpm.overrides` and `pnpm-workspace.yaml` `overrides` to satisfy gate [7]
  and `scripts/check-override-consistency.mjs`. The pnpm workspace already
  carries exactly this pair (`mysql2@<3.22.0: 3.22.0`, `mysql2@<=3.23.0:
  3.23.1`), so this is a mirroring action, not a new pin.

Evidence lines:

```
  node_modules/prisma [dependencies] -> mysql2@3.15.3
```

```
datasource db {
  provider = "postgresql"
```

```
backend/src/platform/platform-release-readiness.helper.ts:181:  /\b(postgres(ql)?|mysql|mongodb(\+srv)?|redis|amqps?):\/\//i,
```

```
@prisma/client load -> mysql2 modules in require.cache before/after: 0 0
mysql2 resolvable from backend: NO
```

```
mysql2 modules in require.cache after @prisma/client attempt: 0
mysql2 installed version: 3.15.3
prisma installed version: 7.10.0
backend/package.json lists prisma in dependencies: ^7.9.1
```

```
  mysql2@<3.22.0: 3.22.0
  mysql2@<=3.23.0: 3.23.1
```

### F-03 — `prisma` 7.10.0 — MODERATE (effect of `mysql2`)

`prisma` is reported MODERATE only because it depends on the vulnerable
`mysql2`; it carries no advisory of its own. Fixed by the F-02 override.
`prisma` is a direct production dependency, but it is the CLI (the Dockerfile
comment claims it is in `devDependencies`, which is stale — it is in
`dependencies`), so it is shipped in the production image even though the
runtime only needs `@prisma/client`.

### F-04 — `fast-xml-parser` 5.11.2 — LOW — GHSA-474x-hrwr-fgx4

- **Package / installed version:** `fast-xml-parser` 5.11.2, reached through
  `backend > firebase-admin@13.10.0 > @google-cloud/storage@7.22.0 >
  fast-xml-parser`.
- **Fixed version:** 5.12.0 (5.12.1 is the current release).
- **Reachable from production code?** **No.** `@google-cloud/storage` is an
  *optional* dependency of `firebase-admin`, and the backend uses only
  `firebase-admin`'s messaging namespace: the sole production import is
  `import * as admin from 'firebase-admin'` in
  `backend/src/notifications/notification-push.service.ts`. The Firebase
  Storage namespace is never used (`admin.storage` / `.storage()` have no
  match in backend source), the storage module requires
  `@google-cloud/storage` lazily only when a Storage bucket is opened, and
  requiring `firebase-admin` loads **zero** `@google-cloud/storage` modules.
- **Minimal upgrade:** pin `fast-xml-parser` to `5.12.0` (or `5.12.1`) in the
  backend override set, or bump the `@google-cloud/storage` optional
  dependency that carries it.

Evidence lines:

```
  node_modules/@google-cloud/storage [dependencies] -> fast-xml-parser@^5.3.4
```

```
@google-cloud/storage modules loaded before/after require(firebase-admin): 0 0
```

```
--- E-C: backend admin.storage/.storage() in prod src ---
       0
```

### F-05 — `next` 16.4.1 — 7 x MODERATE (marketing surface)

- **Package / installed version:** `next` 16.4.1, direct dependency of
  `apps/marketing` (`"next": "^16.4.1"`) and pinned exactly to `16.4.1` by
  the `pnpm.overrides` block.
- **Fixed version:** 16.4.5 for GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8,
  GHSA-pc58-hwjq-p385, GHSA-rhh4-g77r-r9qj and GHSA-vvgp-ww4w-46vf;
  GHSA-7qx7-33qx-rqx2 and GHSA-f3mh-rxg3-f5g2 (image-optimization SVG
  rejection bypass and HttpOnly cookie exposure on Edge routes) list
  15.5.29 as the first patched version for the 15.x line, which does not
  apply to the 16.4.x line — 16.4.5 covers both.
- **Reachable from production code?** **The vulnerable features are not used.**
  All seven advisories concern `use cache` / `unstable_cache` root-param
  cache disclosure and poisoning, Cache Components fallback-shell poisoning,
  the image-optimization SVG rejection bypass, and HttpOnly cookie exposure
  through internal response headers on Edge-runtime routes. The marketing
  surface has: no `use cache` or `unstable_cache` call, no `next/image`
  import, no route handlers, no explicit `runtime` export (so no Edge
  runtime), and no `cookies()` usage. It renders static marketing pages and
  applies a CSP nonce in `apps/marketing/src/proxy.ts`.
- **Minimal upgrade:** bump the `pnpm.overrides` pin `next: 16.4.1` →
  `16.4.5` (or `16.4.6`, the latest 16.4.x) in **both**
  `package.json` `pnpm.overrides` and `pnpm-workspace.yaml` `overrides`,
  then regenerate `pnpm-lock.yaml`. `apps/marketing/package.json` already
  declares `^16.4.1`, so the override bump alone changes the resolved
  version without a manifest edit.

Evidence lines:

```
--- E-B: marketing: next/image import / use cache / unstable_cache / cookies() ---
from ['"]next/image['"] =>        0
unstable_cache =>        0
cookies() =>        0
'use cache' directive =>        0
export const runtime =>        0
marketing route handlers =>        0
```

```
1247486 | next | vulnerable_versions=>=16.3.0 <=16.4.4 | patched_versions=>=16.4.5 | https://github.com/advisories/GHSA-mfr8-8qww-v76h
1247712 | next | vulnerable_versions=>=16.2.0 <=16.4.4 | patched_versions=>=16.4.5 | https://github.com/advisories/GHSA-vc7v-qv4w-wrv8
1248078 | next | vulnerable_versions=>=16.0.0 <=16.4.4 | patched_versions=>=16.4.5 | https://github.com/advisories/GHSA-7qx7-33qx-rqx2
1248080 | next | vulnerable_versions=>=16.0.0 <=16.4.4 | patched_versions=>=16.4.5 | https://github.com/advisories/GHSA-f3mh-rxg3-f5g2
1248083 | next | vulnerable_versions=>=16.0.0 <=16.4.4 | patched_versions=>=16.4.5 | https://github.com/advisories/GHSA-pc58-hwjq-p385
1248084 | next | vulnerable_versions=>=16.0.0 <=16.4.4 | patched_versions=>=16.4.5 | https://github.com/advisories/GHSA-rhh4-g77r-r9qj
1248085 | next | vulnerable_versions=>=16.4.0 <=16.4.4 | patched_versions=>=16.4.5 | https://github.com/advisories/GHSA-vvgp-ww4w-46vf
```

```
16.4.x: ['16.4.0', '16.4.1', '16.4.2', '16.4.3', '16.4.4', '16.4.5', '16.4.6']
```

### F-06 — `i18next` 25.10.10 — MODERATE — GHSA-6jcc-5g8w-32mx (CVE-2026-63402)

- **Package / installed version:** `i18next` 25.10.10, direct dependency of
  `apps/portal` (`"i18next": "^25.10.10"`), also reached through
  `react-i18next@16.6.6`.
- **Fixed version:** 26.3.4.
- **Nature:** `deepExtend` (reached via the public
  `addResourceBundle(lng, ns, data, deep, overwrite)` API) checks key
  existence with the `in` operator, which walks the prototype chain, so a
  source key matching an inherited built-in recurses into the shared
  `Object.prototype` object and — with `overwrite: true` — can corrupt
  `Object.prototype.hasOwnProperty.call` process-wide.
- **Reachable from production code?** **The vulnerable call configuration is
  not used.** The portal's only `addResourceBundle` call passes
  `overwrite: false`, and the advisory states the issue is "gated behind a
  non-default call configuration" — the corruption path requires
  `overwrite: true`. The installed i18next 25.10.10 confirms the vulnerable
  `in`-based `deepExtend` is present, and the portal's call site is
  `i18n.addResourceBundle(lng, ns, translations, /* deep */ true, /* overwrite */ false)`.
  The resource bundles are static, locally-imported JSON files, so no
  attacker-controlled key can reach the merge.
- **Minimal upgrade:** bump `i18next` to `>=26.3.4` in `apps/portal`. This is
  a major-version jump, and `react-i18next@16.6.6` declares the peer range
  `i18next: >= 25.10.9`; `react-i18next` 16.6.6 does not list `26.x` as a
  satisfied peer, so the portal's `react-i18next` must move in lockstep
  (16.x has no release newer than 16.6.6; the current `react-i18next` major
  is 18.0.3, which requires `i18next >= 27.0.1`). Treat this as a
  coordinated `i18next` + `react-i18next` upgrade with a portal regression
  pass, not a one-line bump.

Evidence lines:

```
i18n.addResourceBundle(lng, ns, translations, /* deep */ true, /* overwrite */ false);
```

```
const deepExtend = (target, source, overwrite) => {
  for (const prop in source) {
    if (prop !== '__proto__' && prop !== 'constructor') {
      if (prop in target) {
```

```
This issue is in i18next core, via a different mechanism (the `in` operator in `deepExtend`), and is gated behind a non-default call configuration.
```

```
{
  "react": ">= 16.8.0",
  "i18next": ">= 25.10.9",
  "typescript": "^5 || ^6"
}
```

### F-07 — `fast-xml-parser` 5.11.2 — LOW (workspace tree)

Same package and version as F-04, reached in the pnpm workspace through the
same `backend > firebase-admin > @google-cloud/storage` chain (the backend is
also a pnpm workspace importer). The reachability analysis and minimal
upgrade are identical to F-04; a single `fast-xml-parser` override pin
resolves it in both trees.

---

## 4. Existing CI gates (context for the findings above)

The repository already gates this surface. Running the actual gate scripts
against this tree:

- Workspace production audit gate (threshold HIGH, exceptions only via
  `security/supply-chain-exceptions.json`, which is empty):
  `supply-chain-exceptions: PASS exceptions=0 evidence=1` — the workspace has
  no HIGH/CRITICAL production advisory.
- Backend production audit gate (threshold CRITICAL):
  `CI_GATE_BACKEND_CRITICAL_exit=0`. The backend's two HIGH advisories do not
  fail that gate, which is why they survive in the shipped tree.
- Override consistency gate: `override-consistency: PASS overrides=102`.
- React Router RSC applicability guard: `PASS: GHSA-qwww-vcr4-c8h2
  applicability guard found no React Router RSC APIs or runtime dependencies
  (7938 source files scanned)`.

Note the asymmetry this audit exposes: the workspace gate fails at HIGH while
the backend gate fails only at CRITICAL, so exactly the two HIGH findings
above (F-01, F-02) sit below the backend gate's threshold with no registered
exception. The `security/supply-chain-exceptions.json` register is empty
(`"exceptions": []`), so these two are not documented, owner-assigned
acceptances — they are simply under a lower gate.

---

## 5. Summary

- CRITICAL: **0**
- HIGH: **2** — `follow-redirects` 1.16.1 (F-01) and `mysql2` 3.15.3 (F-02),
  both in the backend npm tree, neither reachable from production code
  (F-01: no caller sets `sensitiveHeaders`, and axios normalizes the option;
  F-02: BrightPath is PostgreSQL-only and never imports `mysql2`).
- Reachable HIGH/CRITICAL: **none**.
- MODERATE advisories: 8 distinct — `next` x7 (marketing) and `i18next` x1
  (portal). The backend npm tree additionally reports two MODERATE-scoped
  entries that are not separate advisories: `prisma` (an effect of
  `mysql2`) and the `mysql2` GHSA-rgwj-5xj2-c3m3 zlib advisory, which is
  cleared by the same `mysql2` 3.23.1 pin as the HIGH one.
- LOW: 1 (`fast-xml-parser` 5.11.2, optional Firebase Storage chain).
- Flutter: 34 direct dependencies, 18 with newer versions available, **0**
  flagged by any known advisory.
- All lockfiles that matter are committed and pinned; both committed Dart
  lockfiles and the pnpm lockfile reproduce byte-for-byte from their
  manifests.
- Minimal remediations, in order of cost: (1) mirror the existing pnpm
  `follow-redirects` 1.16.2 and `mysql2` 3.23.1 pins into
  `backend/package.json` `overrides` + regenerate the backend lock; (2) bump
  the `next` override pin 16.4.1 → 16.4.5 in both override manifests; (3)
  pin `fast-xml-parser` to 5.12.0 in the override set; (4) plan the
  `i18next`/`react-i18next` major-version pair as its own change.

SUPPLY: CRITICAL=0 HIGH=2 REACHABLE_HIGH_OR_CRITICAL=none


---

## 6. Remediation — backend npm tree (F-01, F-02)

Parents (from `backend/package-lock.json`):

- `follow-redirects` 1.16.1 is pulled by `axios` 1.20.0 (`follow-redirects:
  ^1.16.0`; axios is a direct dependency and is also reached through
  `@nestjs/axios`, `africastalking` and `ts-node`).
- `mysql2` 3.15.3 was pinned exactly by `prisma` 7.10.0 (direct dependency,
  range `^7.9.1`). `prisma` 7.10.1 depends on `mysql2` 3.24.4.

Fix: no `overrides` entry was needed. Both fixes are in-range lockfile
updates regenerated by npm (`npm update prisma @prisma/client
follow-redirects --package-lock-only --ignore-scripts`):

- `prisma` / `@prisma/client` 7.10.0 → 7.10.1 (kept in lock-step), which
  moves `mysql2` 3.15.3 → 3.24.4 (>= 3.23.1).
- `follow-redirects` 1.16.1 → 1.16.3 (>= 1.16.2, within axios's `^1.16.0`).

`backend/package.json` is unchanged; only `backend/package-lock.json` moved.

`cd backend && npm audit --omit=dev`:

- Before: `4 vulnerabilities (1 low, 1 moderate, 2 high)` — follow-redirects
  (GHSA-mrwp-f3q8-3g9p), mysql2 (GHSA-3f6p-5ww8-9rcr, GHSA-rgwj-5xj2-c3m3),
  prisma (via mysql2), fast-xml-parser.
- After: `1 low severity vulnerability` — only `fast-xml-parser`
  (GHSA-474x-hrwr-fgx4) remains; HIGH=0, CRITICAL=0.

Verification ran against a clean `npm ci --ignore-scripts` install of the
regenerated lock in an isolated copy of the tracked backend tree (no `.env`):
`npx prisma generate` (Prisma Client v7.10.1), `tsc -p tsconfig.build.json
--noEmit` (exit 0), and Jest (`--maxWorkers=3`) over `src/prisma`,
`src/integrations`, `src/communication/sms` and the axios-using finance
provider/gateway suites: 106 suites, 1212 tests passed. This is diagnostic
unit evidence, not the canonical backend verification receipt.

SUPPLY (backend, after): CRITICAL=0 HIGH=0
