# T14 — Android static-security assessment (2026-12-07 task)

## Outcome and evidence boundary

**PARTIAL. MobSF APK assessment: NOT RUN.** The required release build and
prescribed debug fallback both exited 1; no APK was available for this assessment.
The official MobSF image was absent from the local Docker inventory, and
`mobsfscan` was not on PATH. No scanner was downloaded or installed. The independent
source review below is not a substitute for an APK scan, a merged-manifest review,
a device custody/backup test, MASVS completion, or release approval.

- Checkout: `feature/def-t14-mobsf-20261207`.
- Reviewed HEAD: `744c0648c6eae4f773729a9765290713aed15eec`.
- Flutter source tree identity (`git rev-parse HEAD:apps/flutter`):
  `96bbf5d7f3f528ffde6b395dd5e0545859f7040d`.
- Pinned executable: `/Users/milto/development/flutter-3.44.2/bin/flutter`.
  Its version command returned Flutter 3.44.2, framework revision `c9a6c48423`,
  Dart 3.12.2, exit 0.
- Scope authority: the assigned T14 prompt; the owner's
  `security-adversarial-loop.md` was read in full, including the local-only hard
  rules, attack loop, native-app surface S8, and MobSF tool entry in part 8.
- Review criteria: root/scoped `AGENTS.md`, `INV-SEC-021` (platform TLS),
  `INV-SEC-024` (legacy credential migration), and the scoped native custody and
  backup requirements referenced by the implementation.
- Only evidence is delivered. No application security fix or lifecycle closure
  is claimed. No app was launched and no hosted endpoint was probed.

`git status --short` was empty at the baseline. The required Flutter build's pub
resolution printed `Changed 7 dependencies!` and changed the tracked Flutter
lockfile. Those build-only changes were reversed to its exact HEAD contents;
`git diff --quiet -- apps/flutter/pubspec.lock` subsequently exited 0 and printed
`Flutter lockfile matches HEAD after reversing build-only resolution changes`.
There is no lockfile update in the delivered diff. No successful exact-lock APK
build is claimed.

## Commands actually exercised

Commands below ran in this session. Root means
`/Users/milto/Projects/BrightPath-runtime/work/w-def-t14-mobsf-1207`.
Errors are excerpts of actual output, not inferred diagnoses.

### C1 — Version (PASS, exit 0)

Working directory: root.

```sh
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter --version
```

```text
Flutter 3.44.2 • channel [user-branch] • unknown source
Tools • Dart 3.12.2 • DevTools 2.57.0
```

### C2 — Canonical generation prerequisite (FAILED, exit 250)

Working directory: root. The second command did not start because of `&&`.

```sh
(cd packages/dart-sdk && FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build) && (cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/dart run build_runner build)
```

```text
../../runtime/bin/snapshot_utils.cc: 269: error: Failed to resolve symbol 'kDartIsolateSnapshotData'
version=3.12.2 (stable) (Tue Jun 9 01:11:39 2026 -0700) on "macos_arm64"
```

The runtime-symbol error's cause is not established. No alternate SDK, generated
stub, dependency suppression, or SDK/cache repair was substituted. The following
APK attempts were the task's explicitly requested diagnostics, not canonical
verification consumers credited after successful generation.

### C3 — Required release command (FAILED, exit 1)

Working directory: `apps/flutter`.

```sh
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter build apk --release
```

```text
Release signing is not configured. Provide android/key.properties and its keystore, or set BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE=true only for a compile check.
Gradle task assembleRelease failed with exit code 1
```

The reported Gradle location was `android/app/build.gradle.kts:52`. This is the
intentional signing guard, not evidence of an insecure signing fallback. The
command in the task does not itself set the explicit non-publishable-release
opt-in required by this checkout. Signing credentials and keystores were not read
or created; the signing guard was not removed. The prescribed debug fallback was
attempted instead.

### C4 — Prescribed debug fallback (FAILED, exit 1)

Working directory: `apps/flutter`.

```sh
FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter build apk --debug
```

```text
lib/core/database/app_database.dart:26:6: Error: Error when reading 'lib/core/database/app_database.g.dart': No such file or directory
Target kernel_snapshot_program failed: Exception
Execution failed for task ':app:compileFlutterBuildDebug'.
Gradle task assembleDebug failed with exit code 1
```

Other Drift DAO generated parts were also reported missing. This attempt does
not prove an application logic defect independent of the failed generation
prerequisite. The build also warned about future Flutter incompatibility with
the Kotlin Gradle Plugin used by the app, `package_info_plus`, and
`workmanager_android`; no plugin or build configuration was changed here.

### C5 — Scanner inventory (inventory succeeded; scan NOT RUN)

Working directory: root.

```sh
docker image ls --digests --no-trunc opensecurity/mobile-security-framework-mobsf
```

Exit 0; only the column header was returned, with no image rows:

```text
REPOSITORY   TAG       DIGEST    IMAGE ID   CREATED   SIZE
```

The separately exercised lookup preserves its own exit status:

```sh
command -v mobsfscan; result=$?; printf 'mobsfscan_lookup_exit_code=%s\n' "$result"; exit "$result"
```

Exit 1:

```text
mobsfscan_lookup_exit_code=1
```

There was no local digest to select. A successful inventory command is not a
successful scan. No MobSF rule IDs, scores, binary findings or scanner JSON exist
for this run.

### C6 — Existing platform-TLS source guard (PASS, combined exit 0)

Working directory: root.

```sh
node scripts/check-flutter-transport-trust.mjs --selftest && node scripts/check-flutter-transport-trust.mjs
```

```text
PASS: Flutter transport-trust checker selftest
PASS: Flutter uses platform TLS only (787 Dart files plus Android/iOS policy inputs)
```

This is the repository's source guard and in-memory positive/negative selftest,
not an APK or on-device TLS test. Its reported Dart corpus includes available
generated sources; it is not a count of handwritten application files. The
separate Node test suite, Flutter test suites and full CI battery were not run.

### C7 — Supplementary credential-store sweep (INCOMPLETE, exit 124)

Working directory: root.

```sh
node scripts/session-custody-store-scan.mjs
```

```text
[Command timed out after 60s]
```

No completed result was returned. No credential-store gate PASS, clean scan, or
absence claim is inferred from that timeout. The source trace below remains a
manual review, not a replacement scanner result.

## Findings and triage

These are source/build observations, not invented MobSF detections. No runtime
exploit was reproduced. Severity is scoped to the stated condition; an assurance
blocker is not automatically a confirmed application vulnerability.

| ID | Severity / category | Evidence location | Real for this build? | Smallest change or disposition |
| --- | --- | --- | --- | --- |
| T14-F01 | Low — conditional local-lab target-selection risk | `apps/flutter/lib/core/api/api_endpoint.dart:1-14`; `apps/flutter/lib/core/auth/supabase_build_config.dart:1-12`; `apps/flutter/lib/features/dashboard/screens/instructor_home_screen.dart:10-21`; health derivation at `apps/flutter/lib/core/offline/connectivity_monitor.dart:15-20` | The source defaults select a hosted backend, hosted Auth project, and hosted portal when build defines are absent. The task's unconfigured commands supply no target overrides. No runnable APK was produced or launched, and no request to those hosts was tested. This is not a demonstrated token leak or server authorization bypass. | Before any runtime lab work, require an explicit approved local HTTPS target set and synthetic Auth configuration; reject missing/hosted target configuration in the lab launcher. Do not launch an unconfigured artifact. Product default changes need separate approval. |
| T14-F02 | Informational — public-key candidate, not a demonstrated secret | `apps/flutter/lib/core/auth/supabase_build_config.dart:2-11`; consumption at `apps/flutter/lib/app_bootstrap.dart:74-88` | A hard-coded publishable Supabase client key is present in source. Its value is intentionally not copied into this report. Publishable client configuration is not a service-role/private signing credential. No provider-side privileges were probed; this is not proof of backend/RLS safety. | Do not rotate or move a public client identifier merely to suppress a scanner. Supply the synthetic local project's public configuration for the lab; reject any privileged key from client build inputs. Inspect the eventual APK separately. |
| T14-F03 | Informational — intentional exported launcher, not a confirmed exposure | `apps/flutter/android/app/src/main/AndroidManifest.xml:32-53`; `apps/flutter/android/app/src/main/kotlin/school/brightpath/brightpath/MainActivity.kt:7-22` | `.MainActivity` explicitly exports the MAIN/LAUNCHER entry. The activity contains Flutter engine setup and a fixed key-hardware method channel, not a business-data intent handler. This is a source observation only; dependency-exported components in a merged APK remain unverified. | Preserve launcher availability. Inspect the rebuilt APK's merged manifest and independently authorize any additional exported component; do not blindly set the launcher non-exported. |
| T14-F04 | Informational — build/assessment blocker, not a signing vulnerability | C2-C4; `apps/flutter/android/app/build.gradle.kts:44-55,126-132` | Release construction was refused by the explicit signing guard. Debug construction failed on missing generated Drift parts after C2 failed. Neither is a successfully scanned build. | Resolve the pinned-runtime generation error, regenerate in canonical order, then repeat the build. If separately authorized, use the existing explicit debug-signed release compile-check opt-in, not a real upload key or a weakened signing guard. |

## Independent source review

### Manifest and network policy

| Control | Source evidence | Assessment and limitation |
| --- | --- | --- |
| Exported components | Main manifest `:32-53`; Firebase provider removal `:62-65`; debug/profile manifests `:1-7` | The directly declared active component is the exported launcher. The Firebase provider node is a manifest-merger removal, not an enabled provider. No incoming VIEW/BROWSABLE app-link filter is declared in the reviewed app manifests. The `<queries>` block at `:80-92` is outgoing package visibility, not an exported handler. Transitive component exports require the missing merged APK. |
| Backup | Main manifest `:28-30`; `res/xml/backup_rules.xml:5-16`; `res/xml/data_extraction_rules.xml:6-31` | `allowBackup="false"` is explicit, with exclusions for the three secure-storage preference files, legacy Flutter preferences, and `app_flutter/brightpath.sqlite` plus WAL/SHM in cloud backup and device transfer. These are configuration observations, not OEM/device backup or restore proof. |
| Cleartext / trust anchors | Main manifest `:31`; `res/xml/network_security_config.xml:9-15`; `core/api/api_endpoint.dart:21-40`; `core/api/api_client.dart:34-51` | Base cleartext traffic is denied, system roots are explicit, and the canonical Dio API endpoint requires HTTPS without userinfo/query/fragment. The existing source guard passed (C6). No trust-all callback or debug trust relaxation was introduced. Absent certificate pinning is intentional under `INV-SEC-021`, not a finding to fix without a rotation/recovery ADR. |
| Debuggability | App main/debug/profile manifests; `android/app/build.gradle.kts:105-133` | The reviewed app manifests do not set `android:debuggable`. Build-type/tool-generated flags must be read from the eventual APK. A debug-signed release-mode compile artifact is not synonymous with a debuggable APK; the failed debug fallback supplies neither release nor binary flag evidence. |

### Permissions requested versus used

Only source-declared grants can be reconciled here; transitive merged permissions
and actual runtime prompts were not measured.

| Permission / declaration | Source use | Disposition |
| --- | --- | --- |
| `INTERNET` (`AndroidManifest.xml:4`, also debug/profile `:6`) | Dio API transport at `core/api/api_client.dart:34-51`, Auth initialization at `app_bootstrap.dart:74-88`, reachability at `core/offline/connectivity_monitor.dart:43-47` | Justified by network functions. This does not authorize contacting hosted services in the lab. |
| `ACCESS_NETWORK_STATE` (`AndroidManifest.xml:5`) | `Connectivity().checkConnectivity()` and connectivity-change stream at `core/offline/connectivity_monitor.dart:92-93` | Justified by interface monitoring. |
| `CAMERA` (`AndroidManifest.xml:7`) | Camera/gallery chooser at `shared/widgets/image_picker_widget_parts.dart:55-63`; `ImagePicker.pickImage` at `shared/widgets/image_picker_widget.dart:69-81` | Purpose exists for a user-selected camera attachment. Plugin-mediated runtime permission handling and denial/recovery still require the built app/device; the Dart caller is not proof of a granted permission. |
| `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_AUDIO`, `READ_EXTERNAL_STORAGE` (`AndroidManifest.xml:11-22`) | One-shot image selection through `ImagePicker`, not a broad media-library workflow | All four nodes use `tools:node="remove"`; they are removal instructions, not requested grants. Verify their absence in the merged APK. |
| Notification/background/plugin permissions | `pubspec.yaml:47,50-52`; push request call at `core/notifications/push_notification_service.dart:46-60` | The app manifest does not enumerate the complete dependency permission set. Push admission has an empty approved-profile set at `core/notifications/push_provider_admission.dart:25`; initialization returns before Firebase when unadmitted (`:76-79`). Do not infer dependency permissions disappeared just because Dart disables a feature. Inventory the merged artifact before alleging unused permissions. |

### Credential custody and other persisted data

The source trace is bootstrap → native session authority → gated
`SecureSupabaseLocalStorage` → `NativeSessionEntryWriter` → `appSecureStorage`.
Relevant boundaries:

- `apps/flutter/lib/app_bootstrap.dart:52-88` initializes the authority's adapter
  before constructing provider Auth and passes it into native Auth options.
- `apps/flutter/lib/core/auth/app_secure_storage.dart:11-15` selects
  `FlutterSecureStorage`; Android options are plugin defaults, not a handwritten
  plaintext store. The reviewed dependency is `flutter_secure_storage` 10.3.1
  (`pubspec.lock:514-521`).
- `apps/flutter/lib/core/auth/secure_supabase_local_storage.dart:35-49,137-189`
  sends session writes to the platform-backed writer and verifies them by
  read-back. It does not use SharedPreferences as the new session store.
- `apps/flutter/lib/core/auth/refresh_only_session.dart:50-66` removes reusable
  access/provider bearer fields from the persisted representation. The expired
  structural placeholder is not treated as a real credential in this review.
- `apps/flutter/lib/core/auth/legacy_session_migrations.dart:81-103` handles
  legacy plaintext preferences: optional verified secure adoption, removal,
  reload and verification. Reading a legacy migration source is not a second
  intentionally active plaintext credential writer.
- `apps/flutter/lib/core/auth/native_session_sdk_bridge.dart:75-81,120-145`
  gates sign-in/persistence; `native_key_hardware.dart:28-38` rejects software or
  unknown Android key levels. Native `KeyHardwareProbe.kt:45-73` queries the
  app key through Android Keystore APIs. This was reviewed, not device-tested.
- `apps/flutter/lib/core/auth/native_custody_activation.dart:28,92-107` has no
  approved custody profile; `native_session_bootstrap.dart:21-27,60-64` selects
  memory-only SDK storage when unadmitted. No debug development opt-in was passed
  by this task. Source references to pending decisions were not treated as owner
  approval or changed here.
- The offline database key is independently generated with `Random.secure()`
  and written/read back through the same adapter in
  `apps/flutter/lib/core/database/local_store_key.dart:64-103`. Database open
  requires the encrypted build (`app_database.dart:119-146`), and
  `pubspec.yaml:103-108` selects SQLCipher. This is not proof of native library
  contents or of ciphertext on disk.

The supplementary credential scanner timed out (C7). Secure-store strength,
backup behavior, key invalidation, shared-device purge, and absence of unexpected
copies in a built app remain unproved by this task.

### Hard-coded endpoints / key candidates and WebView use

Source search used the file tool over `apps/flutter/lib` and Android app source,
returning filenames rather than credential values for key-shaped patterns.
Endpoint candidates were read at their definitions. The runtime endpoint
inventory is the hosted defaults and build overrides in T14-F01; the image-cache
helper's URL is a documentation reference
(`core/performance/image_optimizer_cache.dart:13`), not a separate configured
backend. Sentry uses a build define rather than a checked-in DSN
(`core/monitoring/sentry_service.dart:26-32`); crash admission is separately gated
(`core/monitoring/crash_inventory_gate.dart:62-90,156-165`). The key candidate in
T14-F02 is publishable configuration. A password-pattern hit in
`features/security_trust/security_trust_copy.dart:19` was UI copy, not a password.
No repository-wide or binary secret-scan PASS is asserted. Firebase service
configuration files, signing material, `.env` files, and the keychain were not
opened.

WebView-specific searches returned no matches in `apps/flutter/lib`; reviewed
`pubspec.yaml`/`pubspec.lock` contain no WebView-wrapper dependency. Positive
native entry evidence is `FlutterActivity` (`MainActivity.kt:7`), `runApp` with
`ProviderScope` (`lib/main.dart:57-65`), and `MaterialApp.router`
(`lib/app_root.dart:53-65`). The portal handoff explicitly uses
`LaunchMode.externalApplication` (`core/update/update_launch.dart:7-12`), not an
embedded browser. The reviewed source is a Flutter UI, not a WebView primary
shell. Binary dependency analysis remains unavailable.

## NOT RUN list and approval boundaries

1. **Completed debug-signed release APK:** NOT RUN to completion. C3 exited 1 on
   the exact signing guard error; C2 also failed the required generation
   prerequisite. No release artifact identity, APK hash or signing-certificate
   fingerprint is available.
2. **Debug fallback APK:** NOT RUN to completion. C4 exited 1 on the exact missing
   generated-part error quoted above. It is not a successful replacement scan.
3. **MobSF APK analysis:** NOT RUN. C5 found no local official image, no digest,
   and no installed `mobsfscan`; C3-C4 supplied no APK. No pull, install, container
   start, MobSF upload, dynamic scan, or hosted scan was performed.
4. **Completed credential-store sweep:** NOT RUN to completion. C7 exited 124
   with `[Command timed out after 60s]`; no result was substituted.
5. **Merged APK checks and device proofs:** NOT RUN: final exported components,
   transitive permissions, debuggable flag, signing identity, byte-level secret
   scan, actual network behavior, secure-store extraction and cloud/device backup
   recovery all depend on an artifact or authorized device work not produced here.
6. **Full verification/closure:** NOT RUN: no full CI, Flutter suite, production
   readiness gate, or external penetration test is claimed by this source review.

There was no sandbox-refusal message in the exercised commands. The observed
failures above must not be relabeled as successful tests or as a missing Android
SDK: Gradle actually reached release configuration and debug Dart compilation.

For the absent scanner, the exact acquisition command for orchestrator approval
is below. It is a proposed command, **not executed** in this job:

```sh
docker pull opensecurity/mobile-security-framework-mobsf:latest
```

After an approved acquisition, resolve and record its immutable identity before
execution (also proposed, not run):

```sh
docker image inspect --format '{{json .RepoDigests}}' opensecurity/mobile-security-framework-mobsf:latest
```

`latest` is an acquisition selector, not an approved execution pin. Review the
retrieved provenance and run only its recorded official `@sha256:` digest in the
approved local sandbox, with no credentials/production routes and no application
launch against the defaults. No digest is invented here. Download approval alone
is not an APK-build, container-network, device-test or release approval.

## Fix / follow-up list (not implemented here)

1. Investigate C2's exact pinned-runtime symbol failure with the orchestrator.
   Do not guess its cause, change SDK versions, delete caches, or hand-author
   generated sources to conceal the failure. Regenerate SDK then Flutter sources
   using the canonical commands before claiming any passing build consumer.
2. Reconcile the tracked dependency lock with the pinned SDK under a separately
   authorized dependency change: C3 automatically re-resolved seven packages.
   Keep that diagnostic distinct from exact-lock reproducibility evidence.
3. For a later authorized non-publishable release compile check, use the existing
   explicit opt-in instead of weakening signing controls or accessing real keys:

   ```sh
   BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE=true FLUTTER_SUPPRESS_ANALYTICS=true /Users/milto/development/flutter-3.44.2/bin/flutter build apk --release
   ```

   This proposal was not executed and is not evidence that the build will pass.
   Resolve generation first; supply approved synthetic/local configuration before
   any runtime use. A debug fallback remains diagnostic-only.
4. Obtain approval for scanner acquisition, record the digest, and rerun the
   actual APK scan. Bind the report to the rebuilt source, dependency lock, APK
   SHA-256, build mode and signing identity. Retain scanner output and exit status.
5. Triage each real scanner rule against the merged manifest/decompiled artifact:
   especially exported plugin components, dangerous/unused permissions,
   debuggability, backup exclusions, public identifiers versus privileged keys,
   and any WebView dependency. Do not change intentional controls solely to make
   a scanner score green.
6. Keep T14 open until its binary evidence exists. Follow the owner's separate
   reproduce → minimal fix → regression/mutation proof → retest loop for any
   confirmed vulnerability. None is marked fixed or CLOSED by this document.
