# NF3 — F3 cross-process refresh-lock mutation receipt

## Scope and source binding

- Roadmap item: **35**, bounded task **NF3**, ADR-012 CI-tier **F3**,
  `INV-SEC-025`. The job prompt explicitly delegates the CTO-owned temporary
  OS-lock mutation to this worker; it does not delegate ADR acceptance or
  release.
- Source commit: `5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1`.
- Branch: `feature/p35-f3-cross-process-mutation-20261206`.
- Session started with empty `git status --porcelain` output.
- Target: `apps/flutter/lib/core/auth/native_session_lock.dart:50`, specifically
  `await handle.lock(FileLock.blockingExclusive);`.
- Intended permanent change: this evidence file only. No assertion, test,
  production behavior, ratchet, profile, preflight or lifecycle state is to
  change.

The executable acceptance boundary is the existing two-process test, not a mock
of the lock. It compiles `adr_012_f3_process_helper.dart` to a private kernel,
starts two `flutter_tester` OS processes, asserts distinct child PIDs, and
releases both at a shared barrier. Both use the real session authority, refresh
path, isolate mutex, entry writer and file lock. Only secure storage (an atomic
JSON fixture) and the provider (a loopback HTTP fake, refresh-token reuse
interval zero) are substituted. This is host-side logic evidence, not
Keychain/Keystore or Android/iOS device-custody evidence.

Source references:

- `apps/flutter/test/core/auth/adr_012_f3_cross_process_file_lock_test.dart:109-177`
- `apps/flutter/test/core/auth/adr_012_f3_process_helper.dart:28-58`
- `apps/flutter/test/core/auth/adr_012_f3_support.dart:136-195`
- `apps/flutter/lib/core/auth/native_session_authority.dart:153-174`
- `apps/flutter/lib/core/auth/native_session_isolate_mutex.dart:11-23`
- `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:257-279,518`

The same-process mutex and its memory-only hand-off do not serialize separate
processes. Consequently, the positive two-process case expects two sequential
rotations of different stored tokens and zero reuse revocations; the two-isolate
case expects one rotation and a hand-off. These are different assertions, not
interchangeable proofs. The mutation must fail on provider reuse, not on a
missing SDK, compilation error, timeout, or unavailable tester.

## Host, pinned toolchain and dependency preparation

Commands ran in this private clone on 2026-12-08 UTC. `sw_vers` and `uname -m`
returned macOS `27.2.1`, build `26B131`, `arm64`.

`apps/flutter/.fvmrc` declares Flutter `3.44.2`. The command
`FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter --version`
exited 0 and returned:

```text
Flutter 3.44.2 • channel [user-branch] • unknown source
Framework • revision c9a6c48423 (6 months ago) • 2026-06-10 15:52:41 -0700
Engine • hash 04efd7c093d4e9281d5526ebcad6ecc60ba8badf (revision 77e2e94772) (5 months ago) • 2026-06-10 19:59:06.000Z
Tools • Dart 3.12.2 • DevTools 2.57.0
```

The prepared `.dart_tool/package_config.json` initially referenced the Flutter
SDK on PATH (`/opt/homebrew/share/flutter/packages/...`), not the required
pinned installation. Dependency preparation therefore ran with the full pinned
path. No upgrade or external network request was used.

From `apps/flutter`:

1. `FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter pub get --offline --enforce-lockfile`
   returned `NF3_PUB_GET_EXIT=65`, with the exact refusal:
   ``Unable to satisfy `pubspec.yaml` using `pubspec.lock`.``
2. The explicitly authorized equivalent without enforcement,
   `FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter pub get --offline`,
   returned `Changed 7 dependencies!` and `NF3_PUB_GET_OFFLINE_EXIT=0`. The
   pinned SDK resolved `intl` 0.20.2, `matcher` 0.12.19, `meta` 1.18.0, `test`
   1.31.0, `test_api` 0.7.11, `test_core` 0.6.17 and `vector_math` 2.2.0 rather
   than the base lockfile's 0.20.3, 0.12.20, 1.19.0, 1.31.1, 0.7.12, 0.6.18 and
   2.4.4 respectively. This is an explicit limitation of the runtime binding:
   the proof uses the mandated SDK's compatible offline resolution, not a claim
   that the base lockfile installs unchanged with Flutter 3.44.2.

The effective resolved lockfile SHA-256 was
`72a553d6b2388795d1216f5337f874f9993e05a8e11664e6544f2f4fb16a46b5`; the
committed base lockfile SHA-256 is
`f44770ff7da70974852f9a40b645f102699bb0008650675b868aa903b731383a`.

The broader `docs/audit/VERIFICATION.md` SDK-umbrella generation command writes
under `packages/dart-sdk`, outside this job's write allowlist. That generation
is not run or claimed here; the consumed mobile projection's generated
`native_bind_dto.g.dart` and `serializers.g.dart` are tracked source in this
commit. This scoped receipt does not claim the full canonical Flutter battery,
A4, coverage, or convergence.

App generation, using the pinned SDK's Dart and no conflicting-output deletion:

```sh
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/cache/dart-sdk/bin/dart run build_runner build
```

Result, exit 0:

```text
Built with build_runner/aot in 618s; wrote 2783 outputs.
NF3_APP_GENERATION_EXIT=0
```

Before the proof runs, `pubspec.lock` was restored to its committed bytes. The
restoration command initially copied Git's unrelated commit-graph warning into
the file because terminal stdout and stderr were combined. The resulting
`git diff --exit-code` returned 1; the warning line was removed immediately. The
subsequent check returned the original lockfile SHA-256 above and
`NF3_PREREQUISITE_RESTORE_EXIT=0`. Later Git reads use
`-c core.commitGraph=false` without changing repository configuration. All proof
consumers use `--no-pub`, so they keep the effective pinned-SDK package
configuration without rewriting the restored tracked lockfile.

## Proof execution

All commands below run from `apps/flutter`. Each invocation is a new Flutter
process. Output is captured with `tee`; the shell records the Flutter command's
own exit status using Bash `PIPESTATUS[0]`, not the successful status of `tee`.

### Baseline: exclusive OS lock present

```sh
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter test --concurrency=2 --no-pub --reporter=expanded test/core/auth/adr_012_f3_cross_process_file_lock_test.dart
```

UTC start/end: `2026-12-08T07:17:55Z` / `2026-12-08T07:21:46Z`. One test passed,
zero failed; exit 0:

```text
01:13 +1: All tests passed!
NF3_BASELINE_EXIT=0
```

### Mutation: remove only the exclusive OS-lock acquisition

The sole tracked diff during the mutation was `0` added / `1` deleted line in
`apps/flutter/lib/core/auth/native_session_lock.dart`. No mutex, read, provider
call, persist, unlock, close, assertion or test was changed:

```diff
@@ -47,7 +47,6 @@ class NativeSessionLock {
         final file = File(lockPath);
         await file.parent.create(recursive: true);
         handle = await file.open(mode: FileMode.append);
-        await handle.lock(FileLock.blockingExclusive);
       } on FileSystemException {
         throw const SessionRefreshUnavailable();
       }
```

Mutated source SHA-256:
`429d94276ea173b13adda55737c0a40185fa67a3c25007d91afa09d36e12be33`. The baseline
test command was invoked again on this mutation.

UTC start/end: `2026-12-08T07:22:45Z` / `2026-12-08T07:24:54Z`. Zero tests
passed, one failed; expected exit 1:

```text
01:16 +0 -1: F3 INV-SEC-025 two processes refresh together over one app-support directory: the OS file lock serializes them, the waiter re-reads the rotated entry under the lock, no reuse revocation, generation kept [E]
  Expected: <0>
    Actual: <1>
  a refresh read the entry outside the lock
  test/core/auth/adr_012_f3_cross_process_file_lock_test.dart 160:7  main.<fn>
01:16 +0 -1: Some tests failed.
NF3_MUTATION_EXIT=1
```

The failure is the `provider.reuseRevocations == 0` assertion at test line 160:
the observed count is 1. The prior distinct-PID and child-exit assertions were
reached without failure. This is the requested behavioral mutation kill, not a
compilation or launch failure. It is not reported as a passing test run.

A preceding shell setup attempt used a repo-root-relative hash path while its
working directory was already `apps/flutter` and stopped before launching the
test:
`shasum: apps/flutter/lib/core/auth/native_session_lock.dart: No such file or directory`
(exit 1). The corrected command used `lib/core/auth/native_session_lock.dart`
and Git's `-C ../..`; only the subsequent behavioral failure counts as the
mutation receipt.

### Exact restoration

The removed line was restored through the file-edit tool. Comparison with the
`HEAD` blob, rather than a visually similar rewrite, proves the restored bytes:

```sh
git -c core.commitGraph=false diff --exit-code
git -c core.commitGraph=false rev-parse HEAD:apps/flutter/lib/core/auth/native_session_lock.dart
git hash-object apps/flutter/lib/core/auth/native_session_lock.dart
shasum -a 256 apps/flutter/lib/core/auth/native_session_lock.dart apps/flutter/pubspec.lock
git -c core.commitGraph=false status --porcelain
```

Result, exit 0, before any restored run:

```text
49ed2abc41dbcb43c371b34f4b0d5e2107a8be20
49ed2abc41dbcb43c371b34f4b0d5e2107a8be20
417a2b7d0642aa636ca2167045f0cfa34f8ab14fa7cf1163a26d013ea9e139a1  apps/flutter/lib/core/auth/native_session_lock.dart
f44770ff7da70974852f9a40b645f102699bb0008650675b868aa903b731383a  apps/flutter/pubspec.lock
?? docs/evidence/native/f3-cross-process-mutation-proof.md
NF3_EXACT_RESTORATION_EXIT=0
```

### Restored: isolated cross-process run

The baseline test command was invoked a third time, in a fresh Flutter process
after exact restoration.

UTC start/end: `2026-12-08T07:25:40Z` / `2026-12-08T07:29:33Z`. One test passed,
zero failed; exit 0:

```text
02:32 +1: All tests passed!
NF3_RESTORED_CROSS_PROCESS_EXIT=0
```

### Restored: combined F3 preservation runs

This command ran three times sequentially. Each iteration launched a fresh
Flutter process, with concurrency capped at two; no tests or assertions changed
between runs:

```sh
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter test --concurrency=2 --no-pub --reporter=expanded test/core/auth/adr_012_f3_cross_process_file_lock_test.dart test/core/auth/adr_012_f3_cross_isolate_single_flight_test.dart test/core/auth/adr_012_f3_engine_shutdown_retirement_test.dart
```

| Run              | UTC start              | UTC end                | Verbatim summary               | Exit code / recorded line         |
| ---------------- | ---------------------- | ---------------------- | ------------------------------ | --------------------------------- |
| Restored group 1 | `2026-12-08T07:30:02Z` | `2026-12-08T07:35:36Z` | `01:43 +11: All tests passed!` | 0 / `NF3_RESTORED_GROUP_1_EXIT=0` |
| Restored group 2 | `2026-12-08T07:35:36Z` | `2026-12-08T07:37:30Z` | `01:03 +11: All tests passed!` | 0 / `NF3_RESTORED_GROUP_2_EXIT=0` |
| Restored group 3 | `2026-12-08T07:37:30Z` | `2026-12-08T07:38:13Z` | `00:24 +11: All tests passed!` | 0 / `NF3_RESTORED_GROUP_3_EXIT=0` |

Each group passed 11 tests, with zero failures or skipped-test count. These are
aggregate results across the three named files, not separately timed per-file
passes. Build-generator cache messages saying "skipped" are not skipped tests.

After all proof runs, the tracked diff was still empty and status still named
only this new evidence file. The check ended
`NF3_POST_PROOF_RESTORATION_EXIT=0`.

### Raw local proof logs

Logs are retained under the ignored directory `apps/flutter/build/nf3-proof/` in
this private clone. The relevant result excerpts above are committed here; the
local raw logs are not added to Git. Command: `shasum -a 256` on each log;
exit 0.

| Log                          | SHA-256                                                            |
| ---------------------------- | ------------------------------------------------------------------ |
| `baseline.log`               | `cb336f15d56509c6bff2a8406a26b88ceab5f6f52b33e74a8e36ddefb2c7dfff` |
| `mutation.log`               | `50ba676bb739ffb018f07361d74c039c98eb0aaf66a91b2f828250c3a40b9680` |
| `restored-cross-process.log` | `aa24e3b130e77432cd42b1ae57c25741719bda8a872da4c3c56068a6b58eaea1` |
| `restored-group-1.log`       | `2d0e13f392f22a6d70ca61e7e7412a72edde58c6fe322d0f55187c91baee8fb3` |
| `restored-group-2.log`       | `bc2c67f72ac25858a286c2463ce026e6743bdf1876bf1619012eec2e7cf4b3cb` |
| `restored-group-3.log`       | `111ea02a461e597a9c72f6277e113d0bc33fd9f0059600473d74c6b8df29859c` |

## Additional requested repository checks

These commands ran from the repository root in this session, without baseline
updates or exception changes. They are scoped checker results, not a claim of
full backend verification, CI-wide success, or absence of admitted baseline
debt.

| Command                                                                                                                                              | Exit code | Verbatim result line                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/check-spec-traceability.mjs`                                                                                                           | 0         | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified` (followed by `PASS`)                                                             |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                          | 0         | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned` |
| `node scripts/check-openapi-breaking.mjs`                                                                                                            | 0         | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`                                                                                                          |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                    | 0         | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`                                                                                                                |
| `TMPDIR="$PWD/apps/flutter/build/nf3-proof" DOTENV_CONFIG_PATH=/dev/null node scripts/check-openapi-freshness.mjs` (corrected scratch package scope) | 0         | `PASS: backend/openapi.json exactly matches a fresh deterministic export`                                                                                                                                      |

The separately launched freshness check uses
`TMPDIR="$PWD/apps/flutter/build/nf3-proof" DOTENV_CONFIG_PATH=/dev/null node scripts/check-openapi-freshness.mjs`
so its scratch build stays inside this job's write allowlist and dotenv cannot
read an application secret file. Its first attempt compiled the backend but
failed to launch the offline exporter, exit 1:

```text
ReferenceError: exports is not defined in ES module scope
NF3_OPENAPI_FRESHNESS_EXIT=1
```

The emitted CommonJS `.js` files inherited the repository root's
`"type": "module"` because the scratch directory had deliberately been placed
inside the allowed tree. An ignored, private `package.json` containing
`"type": "commonjs"` was created in `apps/flutter/build/nf3-proof/` to restore
the normal outside-repository scratch package scope; no canonical gate or
backend source changed. The same gate was retried with that scratch-only setup
and completed with exit 0:

```text
PASS: backend/openapi.json exactly matches a fresh deterministic export
NF3_OPENAPI_FRESHNESS_RETRY_EXIT=0
```

No Docker, live provider, deployment, database mutation, GitHub write or
external network operation is part of this proof.

## Tested input digests

Command: `shasum -a 256` on the repository-relative paths below. Exit 0. These
are session measurements, not copied historical evidence.

| Input                                                                              | SHA-256                                                            |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `apps/flutter/.fvmrc`                                                              | `3810455290f304b7ede8a8ce8bbb8c09d6023525f62a931506fd87d0bff94218` |
| `apps/flutter/pubspec.yaml`                                                        | `0d93d9d92ab4096c330a1278ded0df3c045ccbd8fc7d1aba7f420c0749de8c5c` |
| `apps/flutter/.dart_tool/package_config.json` (effective pinned-SDK configuration) | `05a8cbc9d934e825347c1a54e72e29339d52e7f1112d84fc9ccf1dca163f9362` |
| `apps/flutter/lib/core/auth/native_session_lock.dart` (baseline/restored)          | `417a2b7d0642aa636ca2167045f0cfa34f8ab14fa7cf1163a26d013ea9e139a1` |
| `apps/flutter/test/core/auth/adr_012_f3_cross_process_file_lock_test.dart`         | `5f600f8b4a88d0d2cb2592d16730507a65f475ff18e6e00eed86adcd2496920d` |
| `apps/flutter/test/core/auth/adr_012_f3_cross_isolate_single_flight_test.dart`     | `f95bf5668d28de10d5c8ada309a68773b8253a4b4bd095cf007b027a448b0a52` |
| `apps/flutter/test/core/auth/adr_012_f3_engine_shutdown_retirement_test.dart`      | `114dc8e6dbb29103f87df39e708a510488d2564f23b985a164bb6c0855965ff4` |
| `apps/flutter/test/core/auth/adr_012_f3_process_helper.dart`                       | `fbdfdf8acd9732d25c0253aced7a58a21f4e80d8efea8b6c18a1d201028f8ff7` |
| `apps/flutter/test/core/auth/adr_012_f3_support.dart`                              | `d6701c61a14f159d33d80466d664665062d7a61b525d951ea189e3dfbb4108bb` |

## Row movement and explicit non-claims

Roadmap item 35 / NF3: the missing F3 cross-process OS-lock mutation receipt is
now measured locally: the one-line mutant fails on reuse revocation, the source
is byte-restored, and both the isolated case and the three-file F3 group pass
again in fresh processes. This supplies the missing subproof identified by the
F3 row of `docs/evidence/adr012-f1-f15-readiness-20261130.md:27` and its
engineering follow-up at line 91. Those historical rows are not rewritten.

- **Moves:** ADR-012 CI-tier F3's previously unrun cross-process-lock mutation
  subproof, plus fresh preservation evidence for the existing cross-isolate and
  engine-shutdown tests, under the pinned-SDK runtime binding documented above.
- **Does not move:** other ADR-012 F rows, D1-D7 device rows, O1-O11 owner rows,
  the threat-model acceptance status, ADR acceptance, approved native profiles,
  release readiness, live status, or the rest of roadmap item 35.
- No preflight, requirement/register or machine lifecycle row is marked met.
  `INV-SEC-025`'s broader limitations remain; this is not blanket native-session
  conformance. The F3 identifier here is the ADR CI falsifier, not the unrelated
  complete-surface coverage F3 row in `docs/audit/VERIFICATION.md`.
- Full Flutter analyze/suite/coverage, SDK-umbrella generation, canonical
  backend verification, device custody and production-provider behavior are not
  run or certified by this receipt. Only the named local tests and checker
  results above are claimed.
- No permanent product or test change is needed. A future change to the lock,
  process harness, provider fake or pinned runtime requires rerunning this
  proof; do not reuse it as evidence for a different source/runtime tuple.
