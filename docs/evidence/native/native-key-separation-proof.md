# Native-owned storage-key separation — roadmap item 35 (NK)

Status: BLOCKED on the required full Semgrep ratchet: 21 scan errors against a
zero-error baseline. The key-separation implementation and focused proofs are
complete, but the task's full acceptance is not established.

Local enforcement evidence only. This record does not accept ADR-012, enable a
native profile, close a release/preflight/register row, or establish canonical
code convergence.

## Authority, source and scope

- Source commit: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`.
- Branch: `feature/p35-native-key-separation-20261206`.
- Requirement: ADR-012 section 4, item 7 (each new secure-adapter entry extends
  the native-owned closed list); `INV-SEC-070`'s portal-storage prohibition.
- Implementation boundary: `brightpath-no-native-storage-key-in-portal` in
  `.claude/semgrep/brightpath-invariants.yml`.
- Verification boundary: the real locally installed Semgrep engine and the
  checked-in config, not a JavaScript reproduction of the regex.
- Local tools observed: Node `v26.14.0`; Semgrep `1.188.0`, from
  `/opt/homebrew/bin/semgrep`; no installation/download was performed.
- The initial `git status --short` was empty. The source commit and branch were
  read with `git rev-parse HEAD` and `git branch --show-current` in this
  session.

The specification is challenged against the actual Dart definitions and their
secure-storage read/write/delete call sites, including scoped identifiers and
partition delimiters. The falsifier is a portal access to any native-owned entry
that the production rule fails to reject. Non-native portal preferences and
legitimate native storage are independent negative controls. Existing reserved
entries are retained, even when they are not provider credentials.

## Current native secure-adapter key census

All paths below are relative to `apps/flutter/lib/core/`. Prefixes denote
families rather than a single hard-coded principal/session/partition.

| Key or family                                          | Definition and relevant usage                                                                   | Previous rule |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------- |
| `bp_local_store_key_v1`                                | `database/local_store_key.dart:24,76,97`                                                        | Retained      |
| `access_token` (retired)                               | `auth/refresh_only_session.dart:23,25,126`                                                      | Retained      |
| `refresh_token` (retired)                              | `auth/refresh_only_session.dart:24,25,126`                                                      | Retained      |
| `sb-<ref>-auth-token`                                  | `auth/refresh_only_session.dart:33-34`; `auth/secure_supabase_local_storage.dart:176,180`       | Added         |
| `sync_user_id`                                         | `auth/sync_session_fence.dart:5,72,109`                                                         | Retained      |
| `sync_tenant_id`                                       | `auth/sync_session_fence.dart:10,98-100,110`                                                    | Retained      |
| `sync_organization_id`                                 | `auth/sync_session_fence.dart:15,83-85,111`                                                     | Added         |
| `auth_identity_<principal>`                            | `auth/auth_token_store.dart:42,46,55`; `auth/auth_identity_fetcher.dart:98-100,108-109,131,144` | Added         |
| `native_revocation_capability.<session>`               | `auth/native_logout_port.dart:48-52`; `auth/native_logout.dart:95,147,157`                      | Added         |
| `sync_queue`                                           | `offline/sync_queue_persistence.dart:21,58,144`                                                 | Retained      |
| `sync_queue_backup`                                    | `offline/sync_queue_persistence.dart:22,138-142,150`                                            | Retained      |
| `sync_queue_corrupt`                                   | `offline/sync_queue_persistence.dart:23,155,186`                                                | Retained      |
| `offline_operation_records_quarantine`                 | `offline/sync_queue_drift_store.dart:50,113,135-136`                                            | Added         |
| `native_offline_intent_identity.<intent>`              | `offline/lost_response_identity.dart:132,137,154-155,163`                                       | Added         |
| `bp_conduct_draft_key_v1:<tenant/school/principal>`    | `offline/conduct_draft_key_store.dart:35,41,52-59`                                              | Added         |
| `bp_retained_report_v1\|<encoded partition>\|<report>` | `offline/pull/retained_report_client.dart:45,50-51,111,116`                                     | Added         |

This is 16 secure-adapter entries/families, with eight previously unreserved
entries/families. Preferences remain reserved too: `brightpath_event_cursor*`
(`realtime/event_feed_gateway.dart:33,44,55`) and `update_checker_*`
(`update/update_checker_cache.dart:17-18,23,29,35-36`). The previous
`sync_queue\w*`, `_brightpath_\w*`, `_attendance_markable` and `known_absent`
reservations also remain unchanged; the latter metadata names are not
reclassified as credentials by this change.

The new scoped families accept punctuation and template interpolation, not only
`\w`: UUID/identifier hyphens, the revocation/intent dot separators, conduct
partition slashes, and retained-report pipe separators. Names are synthetic test
identifiers, not stored credentials.

## Executable coverage

`scripts/session-custody-store-scan.test.mjs` retains every pre-existing
assertion and adds:

1. A source-bound census: each key definition must still exist in its owning
   Dart source, otherwise review of the census is required.
2. A real-engine fixture scan using the checked-in config, `--jobs=3`, no
   metrics/version check, and an explicit fixture project root. It fails on
   scanner unavailability, parser errors, an unscanned expected target, a
   missing finding, or a finding in a legitimate control.
3. Seventeen key groups: the 16 census entries/families and 12 samples of the
   old reservations. Across both browser stores, all three quote forms, and
   get/set/remove/bracket access, the expected population is 912 rejected
   accesses. Prefix-boundary, punctuation, template and near-miss controls are
   included. The native control uses secure-storage reads and a legitimate
   update-checker preference write. Test-path exclusion is retained.

The planned proof command also exposed a quadratic prerequisite check in
`scripts/session-custody-store-scan.mjs`: the IndexedDB rule's whole-file
regular expression was run again for every statement, including the generated
2,575,482-byte Supabase type map. The equivalent file-level prerequisite now
runs once per source file, without excluding any file, statement or sink. A
regression test checks absent/present imports and sinks on either side of the
import. This additional scripts-only change makes the required full-suite proof
executable without narrowing its population.

Count calculation executed against the actual test constants returned:

```text
{"censusEntries":16,"reservedSamples":12,"keyGroups":17,"portalAccesses":912}
census_count_exit=0
```

### Before/after falsifier at the real rule boundary

An isolated fixture held one portal `localStorage.getItem` call for each of the
eight missing families, and a legitimate native secure-storage control. The same
assertion command ran the actual Semgrep binary with:

```sh
semgrep scan --project-root . --disable-version-check --no-git-ignore \
  --metrics=off --jobs=3 --quiet --json --error \
  --config /Users/milto/Projects/BrightPath-runtime/work/w-p35-native-key-separation-1206/.claude/semgrep/brightpath-invariants.yml \
  apps/portal/src apps/flutter/lib
```

The Python subprocess assertion verified no scan errors, both exact scanned
paths, the production rule id, Semgrep's refusal exit, and findings on all eight
portal lines. Fixture root:
`/Users/milto/.hermes/cache/scratch/nk-key-separation-9jxnlv6s`.

With the extensions absent (the original source rule), the assertion failed:

```text
NK enforcement: expected 8 portal findings, observed 0; Semgrep exit 0; scanned 2 controls/targets
mutation_missing_extensions_exit=1
```

After extending the closed list, the same assertion passed:

```text
NK enforcement: expected 8 portal findings, observed 8; Semgrep exit 1; scanned 2 controls/targets
restored_extensions_exit=0
```

Semgrep exit 1 above is the expected rejection of planted violations. The
assertion command's exit 0, not Semgrep's exit 1, is the positive proof receipt.

### Required full-run receipts

The first completed post-fix full-suite run executed:

```sh
TMPDIR=/Users/milto/.hermes/cache/scratch node --test --test-concurrency=3 scripts/session-custody-store-scan.test.mjs
```

```text
ℹ NK Semgrep: 17 key groups, 912 portal accesses rejected, 2 scanned legitimate controls, exit 1
ℹ tests 37
ℹ pass 37
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ duration_ms 121493.113375
native_key_tests_exit=0
```

The full suite was then rerun with only the eight new regex alternatives
temporarily removed, retaining every original reservation. It failed on each of
the eight missing entries/families listed in the census, plus the enclosing
real-engine test. All original tests and the IndexedDB prerequisite regression
still passed:

```text
ℹ NK Semgrep: 17 key groups, 480 portal accesses rejected, 2 scanned legitimate controls, exit 1
ℹ tests 37
ℹ pass 28
ℹ fail 9
ℹ cancelled 0
ℹ skipped 0
native_key_mutation_exit=1
```

The eight alternatives were restored in a `finally` block:
`production_rule_restored=True`. The fresh restored-suite run returned:

```text
ℹ NK Semgrep: 17 key groups, 912 portal accesses rejected, 2 scanned legitimate controls, exit 1
ℹ tests 37
ℹ pass 37
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ duration_ms 129478.048958
native_key_restored_tests_exit=0
```

The expected failing mutation run is not counted as a passing run.

The required full ratchet command ran with Semgrep required and parallelism
capped; it FAILED (exit 1):

```sh
TMPDIR=/Users/milto/.hermes/cache/scratch SEMGREP_REQUIRED=1 SEMGREP_JOBS=3 bash scripts/semgrep-invariants-ratchet.sh
```

```text
flutter money scale-2: 787 Dart files, 0 bare-double money fields
semgrep roots scanned: apps/flutter/lib=787, apps/flutter/pubspec.yaml=1, apps/marketing/src=26, apps/portal/src=5430, backend/prisma=2, backend/src=14753, supabase/functions=605
Semgrep scan errors: 21 (baseline 0)
FAIL: Semgrep reported new or changed scan errors; refusing a partial-scan baseline comparison:
native_key_ratchet_exit=1
```

All 21 errors were reported as `Timeout`, in the following exact targets
(repeated rows reflect distinct error fingerprints):

```text
apps/portal/src/components/academic/CoursesTab.tsx: Timeout fingerprint=15e312526344
apps/portal/src/components/academic/CoursesTab.tsx: Timeout fingerprint=ad4372f4210b
apps/portal/src/components/academic/CoursesTab.tsx: Timeout fingerprint=f5381117be37
apps/portal/src/components/analytics/PaymentInsights.tsx: Timeout fingerprint=31bb41410683
apps/portal/src/components/owner/billing/CollectionReportCard.tsx: Timeout fingerprint=8a6472667ba7
apps/portal/src/lib/api/learner-membership/progression.ts: Timeout fingerprint=44a6a1d2a741
apps/portal/src/pages/Students.tsx: Timeout fingerprint=81f1cf939155
apps/portal/src/pages/admin/AIAssistant.tsx: Timeout fingerprint=9df1f801ed52
apps/portal/src/pages/admin/BulkOperationsManager.tsx: Timeout fingerprint=1c2151bbb3be
apps/portal/src/pages/admin/BulkOperationsManager.tsx: Timeout fingerprint=8adc38d1eadc
apps/portal/src/pages/admin/BulkOperationsManager.tsx: Timeout fingerprint=01090ef1c8a0
apps/portal/src/pages/admin/ResearchProjects.tsx: Timeout fingerprint=3784e23076b4
apps/portal/src/pages/counselor/CounselingSessions.tsx: Timeout fingerprint=1d509bd79815
apps/portal/src/pages/platform/TenantAnalyticsComparison.tsx: Timeout fingerprint=03a8f812c5cf
apps/portal/src/pages/primary/PrimaryDashboard.tsx: Timeout fingerprint=cce622ee7807
apps/portal/src/pages/support/matron/Dashboard.tsx: Timeout fingerprint=96a237f5e89d
apps/portal/src/pages/support/procurement/Dashboard.tsx: Timeout fingerprint=6f34d53550ae
backend/src/common/errors/error-codes.ts: Timeout fingerprint=79b031440b00
backend/src/finance-adjustments/rows/sponsor-credit-fixtures.ts: Timeout fingerprint=3552d31ee428
backend/src/financial/financial.service.spec.ts: Timeout fingerprint=65ff1e665a4d
backend/src/release-catalogue/release-catalogue.entries.ts: Timeout fingerprint=7f73df466656
```

The gate correctly refused to compare findings from that partial scan. No
zero-finding claim is made, no error baseline/timeout threshold is changed, and
no cause is inferred from the timeout messages. A complete, zero-error ratchet
rerun remains required. Work stops at this verification blocker rather than
modifying unrelated portal/backend sources or relaxing the gate.

### Additional offline checks executed

| Command                                           | Result from this session                                                                                                                                                                                       | Exit |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `node scripts/check-spec-traceability.mjs`        | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified`; `PASS`                                                                          | 0    |
| `node scripts/check-tenancy-invariants.mjs`       | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` | 0    |
| `node scripts/check-openapi-breaking.mjs`         | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          | 0    |
| `node scripts/check-openapi-response-schemas.mjs` | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                | 0    |
| `node scripts/check-openapi-freshness.mjs`        | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `openapi_freshness_exit=0`                                                                                                          | 0    |

The real repository scanner CLI, `node scripts/session-custody-store-scan.mjs`,
also returned exit 0 with the existing release blocker explicitly retained:

```text
Credential stores verified: native authorities=1, known non-conformances=1 (not a pass; release blockers).
custody_scan_exit=0
```

The ratchet's offline selftests also ran via
`bash scripts/semgrep-invariants-ratchet.sh --selftest` (exit 0):

```text
PASS: semgrep baseline parser selftest (8 cases)
PASS: semgrep target-root derivation selftest (12 cases)
PASS: flutter money-scale selftest (10 cases)
```

Source SHA-256 receipts (`shasum -a 256` on these three files, exit 0):

```text
1f7b1eb2a3bf378825c8d7df86d1d543ac8e0369e4356cdee5730cf4aa48b7c1  .claude/semgrep/brightpath-invariants.yml
3c01e03fa1ec4844dd4f87948e6acfdf6e26be070a1835e11fcfa9eecf1751bc  scripts/session-custody-store-scan.mjs
bc8712b03ab2e5d9639a8a7a8c11f1fd667ec57e9db2015635ab8df008da857c  scripts/session-custody-store-scan.test.mjs
```

Existing tenancy findings, reviewed API exceptions, schema omissions, and the
known generated portal-session non-conformance are not closed by this work. No
baseline, floor, threshold, ratchet, application code, generated contract or
migration is changed.

## Attempts and limitations

- The first full-suite foreground attempt hit its 180-second tool timeout:
  `[Command timed out after 180s]`, exit 124, cancelled 1, no passing tests. Two
  diagnostic full-suite retries (Node 26 without test isolation, and Node 24)
  were stopped by exact recorded owned PIDs rather than leaving duplicate
  expensive scans running; their exits were 137 and 1 respectively. None is used
  as a passing or mutation receipt.
- A further slow pre-optimization suite run was stopped by its exact recorded
  owned child PID. The redundant initial, pre-extension ratchet scan was also
  stopped by exact recorded owned PIDs; it reported `baseline_ratchet_exit=1`
  after `FAIL: semgrep exited 143 — the scan did not run, so its`. That
  incomplete scan is not a baseline or conformance receipt. The post-extension
  ratchet is a separate run.
- An initial standalone Semgrep fixture invocation without `--project-root .`
  scanned zero files. Adding the explicit root made both targets visible. The
  committed test asserts the scanned population and therefore cannot mistake
  that empty walk for evidence.
- A scratch TypeScript fixture's automatic standalone editor lint reported
  `TS2583: Cannot find name 'Map'` from ambient dependency types. That was not a
  project typecheck or a Semgrep parse result, and is not reported as one.
- Prettier was run offline with `npx --no-install prettier --write`. Unrelated
  formatter changes were removed; original assertions and unrelated rules remain
  byte-for-byte unchanged. An intermediate restoration patch was rejected by
  YAML validation and was retried from a full, untruncated read.

## Roadmap/row disposition and recovery

This advances roadmap item 35's local native-key separation enforcement, not its
full gate acceptance: ADR-012 4.7 and the portal-key portion of `INV-SEC-070`,
exercised by the existing Semgrep ratchet gate [8] / verification battery S4. It
does not claim all of feature 41 FR-011, shared-theme/canary controls, ADR-012
F1-F19, D1-D7 or O1-O11, native custody acceptance, hardware evidence, profile
activation, graph admission, release readiness or production status. No
canonical requirement, register, lifecycle or preflight status is manually
changed. In particular, G3.1, G6.4 and G7.6 are not marked met by this local
proof.

Detection remains the existing ratchet plus the key-census/real-engine tests.
Recovery is a reviewed corrective change on a feature branch; do not remove
older reservations or raise a baseline to absorb a new portal violation. No live
provider, deployment, database or GitHub write is part of this work.
