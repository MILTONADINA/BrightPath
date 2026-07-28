# Flutter Native App — Pre-Launch Audit Findings

> Auditor: flutter-native-auditor · Date: 2026-06-10
> Scope: `apps/flutter/lib/**`, `apps/flutter/test/**`, `apps/flutter/integration_test/**`, `android/` (read-only)
> Baseline evidence: `FLUTTER_SUPPRESS_ANALYTICS=true flutter test test/core/offline/ test/core/sync/ test/integration/` → **158 tests, all passed** (Flutter 3.41.5 / Dart 3.11.3).
> Per charter, the following documented deferrals were NOT re-litigated: 500-op queue cap → drift migration (`NATIVE_LAUNCH_PENDING.md` #9), cert pinning (pending stable domain), on-device E2E / low-end-device / store submission (owner-blocked #1/#2/#4).
> Desktop window/tray references below are historical audit evidence from the former target set. As of 2026-07-27 Flutter targets iOS and Android phones only; any remaining desktop coupling in `lib/` is cleanup debt, not a supported platform.

---

## Findings

### FLT-1 · HIGH · Ops stuck in `syncing` after a crash are never recovered — silent offline data loss

- **file:line**: `apps/flutter/lib/core/offline/sync_queue.dart:38-46` (`init()`), `:114-119` (`markSyncing`), `:48-49` (`pending` getter)
- **evidence_command**: `grep -rn "SyncStatus.syncing" apps/flutter/lib/` and read of `init()`
- **evidence_output**: Only ONE production write site: `sync_queue.dart:117: _queue[opIndex].status = SyncStatus.syncing;`. `init()` deserialises persisted ops verbatim with **no** syncing→pending reset. `pending` filters `status == SyncStatus.pending` only; `processQueue` iterates `_queue.pending`; `runQueueFlush` (background isolate) early-returns on `pendingCount == 0`. Test grep: the only `SyncStatus.syncing` hits in `test/` are enum/JSON serialization tests (`sync_queue_extended_enums_test.dart:29`, `sync_queue_extended_json_test.dart:22`) — **no crash-recovery test exists**.
- **root_cause**: `markSyncing()` persists `status=syncing` to secure storage *before* the network call. If the app is killed between `markSyncing` and `markCompleted`/`markFailed` (entirely plausible on 3G with a 30 s sync cadence and aggressive Android OEM process killing), the op is restored on next launch as `syncing` — invisible to `pendingCount`/`failedCount`/`conflictedCount`, never drained by foreground or background sync, yet still occupying a slot toward the 500-op cap. The offline write (attendance mark, clinic visit, patrol round, grade) is silently lost.
- **proposed_fix**: In `SyncQueueManager.init()`, after deserialising, reset any `status == SyncStatus.syncing` op to `SyncStatus.pending` (it is safe to replay: all four payload types use client-generated idempotent IDs and the backend upserts). Persist the repaired queue. Add a unit test: enqueue → `markSyncing` → re-`init()` from same storage → op is pending again and drains.

### FLT-2 · MEDIUM · Corrupt/truncated persisted queue JSON crashes the app at every startup (no recovery guard)

- **file:line**: `apps/flutter/lib/core/offline/sync_queue.dart:38-46` (`init()` — unguarded `jsonDecode`), `apps/flutter/lib/main.dart:53-54` (`await syncQueue.init();` before `runApp`, no try/catch)
- **evidence_command**: Read of `init()` + `main.dart`; `grep -rn "malformed\|corrupt\|FormatException" apps/flutter/test/core/offline/ apps/flutter/test/core/sync/`
- **evidence_output**: `init()` runs `jsonDecode(data) as List` then `SyncOperation.fromJson(...)` with no try/catch. `main.dart:54` awaits it on the pre-first-frame critical path. Grep over the offline/sync tests returns **zero** malformed-payload tests (only round-trip decodes of valid JSON). Contrast: the background isolate path IS guarded (`background_sync.dart:42-47` catches everything).
- **root_cause**: A truncated write (crash mid-`_persist`), an OS backup/restore artifact, or a keystore migration glitch makes `jsonDecode`/`fromJson` throw `FormatException`/`TypeError` inside `init()` → `main()` never reaches `runApp` → **startup crash loop** recoverable only by clearing app data (which also destroys the queued offline writes and the session). Note: the underlying storage-atomicity hardening is the documented drift-migration deferral (#9) and is *not* re-litigated here — this finding is the missing ~5-line graceful-recovery guard, which is independent of that migration.
- **proposed_fix**: Wrap the decode in `init()` in try/catch: on failure, capture the raw payload + exception to Sentry (`SentryService.captureException`), quarantine the raw string under a `sync_queue_corrupt` key (diagnostics/possible manual recovery), reset `_queue = []`, and continue boot. Add tests: `init()` with truncated JSON, non-list JSON, and a list containing a malformed op → empty (or partially salvaged) queue, no throw.

### FLT-3 · HIGH · Sync status counters are non-reactive — indicator and failure banner show a stale one-time snapshot

- **file:line**: `apps/flutter/lib/core/offline/sync_service.dart:183-190` (`syncStateProvider` = plain `Provider` snapshot), `apps/flutter/lib/shared/widgets/sync_status_indicator.dart:14`, `apps/flutter/lib/core/offline/sync_status_banner.dart:52`, `apps/flutter/lib/core/auth/auth_service.dart:114` (only invalidation site)
- **evidence_command**: `grep -rn "invalidate(syncStateProvider\|invalidate(syncQueueProvider" apps/flutter/lib/ apps/flutter/test/`
- **evidence_output**: Exactly two hits, both inside `signOut()` (`auth_service.dart:112,114`). `syncStateProvider` watches `syncQueueProvider`, which is `overrideWithValue(syncQueue)` in `main.dart:67` — a constant that never notifies. `SyncQueueManager` is a plain class (no `ChangeNotifier`/stream). Riverpod caches the computed `SyncState` until invalidation, so `enqueue`/`markCompleted`/`markFailed`/`markConflicted` during a session never update the UI.
- **root_cause**: `SyncStatusIndicator` (mounted in 11 screens' AppBars) and `SyncStatusBanner` (wraps the whole app) read counts that are computed once at first watch and refreshed only on sign-out. A teacher who marks attendance offline sees a pending badge that never appears/never drains; the "N changes couldn't sync" banner for permanently-failed ops (which by design only occur ≥5 retries later) will effectively never show mid-session. This contradicts `sync_service.dart`'s own doc ("count is surfaced to the UI via syncStateProvider") and hollows out the core offline-first trust signal. The existing tests don't catch it because they override `syncStateProvider`/read counts directly off the queue.
- **proposed_fix**: Make the queue observable — e.g. have `SyncQueueManager` extend `ChangeNotifier` (notify in `_persist()`) and convert `syncStateProvider` to recompute on notification (`ChangeNotifierProvider` or a `StreamProvider` fed by a `StreamController` the manager owns); alternatively invalidate `syncStateProvider` from every mutate path. Add a widget test: pump `SyncStatusIndicator` with a real queue, `enqueue` → badge appears; `markCompleted` → badge clears; `markFailed`×5 → banner appears.

### FLT-4 · MEDIUM · Localization is wired but unused — 0 of the feature screens consume the 7-locale catalog

- **file:line**: `apps/flutter/lib/l10n/app_{en,fr,sw,ar,ha,yo,am}.arb` (catalog), `apps/flutter/lib/app_root.dart:31-37` (delegates wired); feature screens e.g. `clinic_visit_form_screen.dart:79` (`'Log Clinic Visit'`), `round_form_screen.dart:67` (`'Patrol Round'`), `sync_status_banner.dart:127` (hardcoded English banner text)
- **evidence_command**: `grep -rln "AppLocalizations" apps/flutter/lib/features/ | wc -l` and per-arb key count (python json, non-`@` keys)
- **evidence_output**: Feature-dir usages: **0** (only `app_root.dart` + the generated `l10n/` files reference `AppLocalizations`). All 7 arb files exist with exactly **40 keys each** (full parity), and spot-checks confirm material translations (sw: `"attendance": "Mahudhurio"`; ar: `"الحضور"` — not English stubs). RTL is genuinely handled (`textDirectionForLocale` + `Directionality`, `app_root.dart:56-62`; `kRtlLanguageCodes={'ar'}`).
- **root_cause**: The l10n infrastructure (delegates, locale resolution, RTL, translated catalog) was built, but every user-facing string in screens, forms, snackbars, tooltips, and the sync banner is a hardcoded English literal. The CLAUDE.md Rule 7 claim of "7+ languages" currently holds only for a 40-key catalog nothing consumes — a French- or Swahili-locale device still renders an all-English app (only Material built-ins localize).
- **proposed_fix**: Thread `AppLocalizations.of(context)` through the feature screens (start with the daily-workflow surfaces: login, attendance, grades, messaging, sync banner/indicator), expanding the catalog as needed; add a CI grep/lint that fails on new hardcoded `Text('...')` literals in `lib/features/` (or adopt `intl_utils`/custom lint), and a widget test pumping one screen under `locale: Locale('sw')` asserting a translated string renders.

### FLT-5 · LOW · minSdk comment/doc drift: code claims API 21, Flutter 3.41.5 actually resolves `flutter.minSdkVersion` = 24

- **file:line**: `apps/flutter/android/app/build.gradle.kts:44-48`
- **evidence_command**: `grep -n "minSdkVersion\|targetSdkVersion\|compileSdkVersion" $FLUTTER_ROOT/packages/flutter_tools/gradle/src/main/kotlin/FlutterExtension.kt`
- **evidence_output**: `val minSdkVersion: Int = 24`, `val targetSdkVersion: Int = 36`, `val compileSdkVersion: Int = 36`. The gradle comment says: "minSdk 21 = Android 5.0 (Lollipop) … flutter.minSdkVersion defaults to 21 but we make it explicit here" — but the build uses `minSdk = flutter.minSdkVersion`, i.e. **24** (Android 7.0).
- **root_cause**: Stale comment from an older Flutter; the ">99% of active devices" coverage claim was reasoned from API 21 but the shipped floor excludes Android 5.x/6.x devices (API 21-23), a non-trivial long tail among low-end devices in target markets.
- **proposed_fix**: Product decision: if Android 5/6 must be supported, pin `minSdk = 21` explicitly (and verify plugin set still supports it — workmanager/firebase floors); otherwise fix the comment and record minSdk 24 in `docs/architecture/specs/UX_SPEC.md` device-floor assumptions. (targetSdk/compileSdk 36 are current — good for Play policy.)

### FLT-6 · LOW · Inconsistent `context.go` vs `context.push` on form/detail entry breaks the back affordance on clinic/security forms

- **file:line**: `apps/flutter/lib/features/clinic/screens/clinic_visits_screen.dart:28`, `nurse_home_screen.dart:46`, `security_home_screen.dart:47,56`, `security_log_screen.dart:55,90`, `dashboard/screens/student_home_screen.dart:73` + `parent_dashboard_widgets.dart:140` (all `context.go(...)` to forms/details) vs `attendance_list_screen.dart:63`, `grades_screen.dart:42`, `messages_screen.dart:26`, `fee_balance_screen.dart:92`, `teacher_dashboard_widgets.dart:32` (all `context.push(...)`)
- **evidence_command**: `grep -rn "Navigator\.push" lib/ | wc -l` → **0**; `grep -rn "context\.go(\|context\.push(" lib/` → 30 go / 5 push; route table read (`app_router.dart:77-196` — all routes are FLAT siblings except `/messages/:conversationId`)
- **evidence_output**: Sampled 5 detail navigations: attendance→mark (push ✓), grades→entry (push ✓), messages→conversation (push ✓), fee→initiate (push ✓), clinic visits→new-visit form (**go ✗**). Because routes are flat, `go` replaces the top-level page: `canPop()` is false on the form, so no AppBar back arrow renders. Mitigations present: the persistent `AppShell` nav remains usable, and save handlers are defensive (`context.canPop() ? context.pop() : context.go('/clinic/visits')` — `clinic_visit_form_screen.dart:65-68`, `round_form_screen.dart:53-56`). The payment pending→result `go` chain is intentionally non-poppable (correct for payment flows).
- **root_cause**: Mixed navigation idioms; forms opened via `go` orphan the user mid-form (no back/cancel except the bottom nav), and abandoning an half-filled clinic/incident form requires navigating away via the shell.
- **proposed_fix**: Use `context.push` for `/clinic/visit/new`, `/security/round/new`, `/security/incident/new`, and the dashboard "fees" links so the back stack and AppBar back-arrow behave like the attendance/grades/messages flows. Keep `go` for the payment pending/result chain.

### FLT-7 · LOW · Queue-full `StateError` message is masked on the online-failure path of all four save services

- **file:line**: `apps/flutter/lib/features/security/screens/round_save_service.dart:101-112`, `clinic/screens/clinic_visit_save_service.dart:118-137` (same pattern in `attendance_save_service.dart:122-127`, `grade_save_service.dart:136-172`)
- **evidence_command**: Read of the catch blocks
- **evidence_output**: `catch (e) { try { await _queueOffline(...); } catch (_) { return RoundSaveResult(success: false, errorMessage: e.toString()); } }` — the inner enqueue exception (`_`) is discarded; the user is shown the *online* error `e`.
- **root_cause**: When an online save fails AND the offline queue is at the 500 cap, `enqueue` throws `StateError('Sync queue is full … Reconnect to sync before saving more.')` — the only actionable guidance — but the snackbar shows the network error instead. (The direct-offline path surfaces it correctly; this is only the fallback path.) The queue-full UX is also untested at the save-service level.
- **proposed_fix**: Catch the enqueue error as `qe` and prefer its message (`errorMessage: qe is StateError ? qe.message : e.toString()`); add a save-service test with a queue stub throwing `StateError` asserting the queue-full guidance reaches the result.

### FLT-8 · LOW · `OptimizedNetworkImage` (lazy + thumbnail + LRU) is built but unused; the app's only network image bypasses it

- **file:line**: `apps/flutter/lib/core/performance/image_optimizer.dart` (definition), `apps/flutter/lib/features/messaging/widgets/message_bubble.dart:59` (raw `Image.network`)
- **evidence_command**: `grep -rln "OptimizedNetworkImage" apps/flutter/lib/` → only its own file; `grep -rn "Image.network" apps/flutter/lib/ | grep -v image_optimizer` → 1 hit
- **evidence_output**: `message_bubble.dart` renders attachment images via `Image.network(url, width: 200, height: 200, …)` with `loadingBuilder`/`errorBuilder` (good) but no `cacheWidth`/`cacheHeight`, no Supabase thumbnail transform, no LRU cache, no lazy loading — a full-resolution photo decodes at native size into a 200×200 box, costing RAM on 2 GB devices. `NATIVE_LAUNCH_PENDING.md` #2 lists "lazy image loading with thumbnails" as already in place — the infrastructure exists but adoption is zero.
- **root_cause**: Component built during the perf pass, never wired into the one consumer.
- **proposed_fix**: Replace the `message_bubble.dart` image with `OptimizedNetworkImage` (or minimally add `cacheWidth: 400, cacheHeight: 400` for 2× DPI); reconcile the doc claim.

### FLT-9 · LOW · Sentry user context omits role (userId/email/tenantId attached; roles available but dropped)

- **file:line**: `apps/flutter/lib/core/auth/auth_service.dart:69-73` (call site), `apps/flutter/lib/core/monitoring/sentry_service.dart:177-191` (`setUser` has no role param)
- **evidence_command**: `grep -rn "SentryService.setUser" apps/flutter/lib/ -C 5`
- **evidence_output**: `SentryService.setUser(id: session.user.id, email: session.user.email, tenantId: state.tenantId)` is called after `_fetchRolesAndTenant()` (so `state.roles` is populated at that point) and cleared with `setUser()` on logout — but `roles` is never passed, and `setUser` has no parameter for it.
- **root_cause**: Crash triage cannot segment by role (teacher vs nurse vs security), which is the primary axis of this app's UX surfaces.
- **proposed_fix**: Add `List<String>? roles` to `setUser` and merge into `SentryUser.data` (`{'tenant_id': …, 'roles': roles.join(',')}`); pass `state.roles` at the call site. (Delivery verification remains owner-blocked; this is config-level only.)

---

## Journey × Coverage Map

Flow-level = a test in `test/integration/` (proxy runners) / `integration_test/` exercising the user journey through real widgets/providers.

| # | Journey | Flow-level test | Unit/widget backing | Verdict |
|---|---------|-----------------|---------------------|---------|
| 1 | Login | `auth_flow_test.dart` (render, empty-field validation, signIn→authenticated) | `login_screen_test`, `auth_service_*` | **COVERED** |
| 2 | Attendance mark + save | `attendance_flow_test.dart` (4 tests incl. class-tap → mark route) | `attendance_save_service_*` (online + offline-queue), contract test | **COVERED** |
| 3 | Grade entry + save | `grade_entry_flow_test.dart` (3 tests incl. saveGrades trigger) | `grade_save_service_*`, provider workflow tests, contract test | **COVERED** |
| 4 | Messaging send/receive | `messaging_flow_test.dart` (list render/seeded, detail render, input text update — **never taps Send**) | `messages_repository_send_test`, optimistic-provider tests | **PARTIAL** — no flow test asserts tap-send → repository call → bubble appears |
| 5 | Timetable view | **NONE** | `timetable_screen_{coverage,layout,slots}_test` | **NO FLOW TEST** (widget-only) |
| 6 | Parent fee payment (M-Pesa) | **NONE** | api/model/provider tests + 4 per-screen widget tests | **NO FLOW TEST** — the fee-balance → initiate → pending → result chain (incl. `extra:` invoice hand-offs, `app_router.dart:125-172`) is never exercised as one journey; highest-risk untested flow (money) |
| 7 | Clinic visit log | **NONE** in `test/integration/` | `clinic_visit_form_screen_save_test` (form→save), save-service online+offline, contract test | **PARTIAL** — widget-level only |
| 8 | Security round log | **NONE** in `test/integration/` | `round_form_screen_test`, `round_save_service_*`, contract test | **PARTIAL** — widget-level only |
| 9 | Role-home dispatch | `app_router_coverage_test` drives the real `routerProvider` (guard redirects, /home) | `home_role_test` (`primaryHomeRole` pure fn), 6 role-dashboard widget tests | **COVERED** (unit + router; no single test walks all 6 roles login→own dashboard) |
| 10 | Offline → sync drain | `offline_sync_flow_test.dart` (enqueue→pending, restart persistence, reconnect drain, dedup) | full `sync_queue`/`sync_service` suites | **COVERED** (logic level; on-device airplane-mode pass is owner-blocked per `NATIVE_LAUNCH_PENDING.md` #1) |

### Sync behaviors WITHOUT any test (all also lack code — see findings)
- `markSyncing` crash-recovery (FLT-1)
- malformed-persisted-JSON recovery at `init()` (FLT-2)
- live reactivity of `syncStateProvider` counters (FLT-3)
- queue-full error message surfacing through save services (FLT-7)

---

## Clean Checks (verified, no finding)

| Check | Evidence |
|-------|----------|
| Queue persists on every enqueue + every status transition | `_persist()` called in `enqueue`/`markSyncing`/`markCompleted`/`markFailed`/`markConflicted`/`clearAll`; tested (`sync_queue_test.dart:49-57`, restart test `:147-157`) |
| Drain order = insertion order | `processes multiple operations in order` passes (`sync_service_process_queue_test.dart:124-136`) |
| Retry/backoff (0/30s/2m/10m/30m cap, max 5 retries → failed) | `_backoffDelay` + skip-under-backoff and retries=0-immediate tests pass |
| 409 → `conflicted` (server wins), surfaced via `conflictedCount` | `handles 409 conflict by marking conflicted` passes |
| Idempotency: client-generated IDs | uuid.v4 for clinic visits/security rounds (`*_save_service.dart`); deterministic stable IDs per (class,date) and (assessment,student,term) for attendance/grades — determinism unit-tested in contract test |
| Contract tests cover ALL FOUR sync tables | `sync_payloads_contract_test.dart` whitelists + required-field checks for `attendance_records`, `grades`, `clinic_visits`, `security_rounds` (incl. DB-enum-safe status values) |
| Capacity guard never drops unresolved ops; in-place dedup allowed at cap | `sync_queue_eviction_test.dart` (4 tests) passes |
| Concurrent drain guard | `_isSyncing` test passes |
| `Navigator.push` count | **0** (grep) — go_router only |
| File-size gate | 0 files >200 lines under the CI rule (`code-quality-gates.yml:38-44` exempts `*.g.dart`, `*.freezed.dart`, `lib/l10n/app_localizations*`); 10 files sit at 190-200 (headroom watch) |
| Forced update | `UpdateGate` wraps the app in `MaterialApp.builder` (`app_root.dart:45`) |
| Portrait lock | mobile-only `SystemChrome.setPreferredOrientations` (`app_bootstrap.dart:21-27`) |
| Startup critical path | only the documented set before first frame: portrait lock, `Supabase.initialize`, desktop window, `AppDatabase.open`, `syncQueue.init`, Sentry zone; Firebase/WorkManager/tray/perf-HUD deferred via `addPostFrameCallback` (`main.dart`, `app_bootstrap.dart:67-119`) |
| Background sync | WorkManager 15-min periodic, network-constrained, never-throw callback, `ExistingPeriodicWorkPolicy.keep` (`background_sync.dart`) |
| Connectivity = real reachability | interface check + 2 s HEAD to backend `/health` (captive-portal safe), reconnect triggers immediate drain (`connectivity_monitor.dart`, `sync_service.dart:66-75`) |
| Sentry config | init no-ops without DSN ✓; `beforeSend` drops debug/profile + network-noise events ✓; `sendDefaultPii=false` ✓; user context set post-login & cleared on logout ✓ (role gap = FLT-9) |
| Release config | R8 + resource shrink, `proguard-rules.pro` exists covering Flutter engine, Firebase/GMS, secure-storage, WorkManager + stack-trace attributes (drift/dio are pure Dart — no rules required); ABI splits (arm64-v8a, armeabi-v7a) + universal APK + AAB language/density/abi splits; release signing via `key.properties` with documented debug fallback; `version: 1.0.0+1`; compileSdk/targetSdk resolve **36** |
| Non-builder `ListView(` | 3 hits, all bounded form columns (clinic/incident/round forms); long lists use `ListView.builder`/`OptimizedList` (28 usages; `OptimizedList` in clinic visits + security log) |
| RTL | `textDirectionForLocale` defined AND used (`app_root.dart:56-62`); `ar` in `kRtlLanguageCodes`; arb catalog has 7 locales × 40 keys, materially translated (consumption gap = FLT-4) |
| Payment deep-link safety | `/payments/{initiate,pending,result}` render a graceful "No invoice/payment data" scaffold when `extra` is missing (`app_router.dart:132-172`) |
| Role guards | prefix-matched guard table covers `/attendance*`, `/grades/entry`, `/payments*`, `/clinic*`, `/security*`; redirect-to-/home tested against the real router |

---

## Summary

9 findings: **2 HIGH** (FLT-1 stuck-`syncing` ops orphaned after crash = silent offline data loss; FLT-3 sync pending/failed counters are a one-time snapshot — the offline trust signal never updates mid-session), **2 MEDIUM** (FLT-2 unguarded corrupt-queue JSON = startup crash loop; FLT-4 l10n catalog translated for 7 locales but consumed by 0 feature screens), **5 LOW** (minSdk 24-vs-21 doc drift, go/push form inconsistency, masked queue-full error, unused OptimizedNetworkImage, Sentry role missing).
Offline-sync core is otherwise well-tested (persist/drain-order/backoff/409/idempotency/cap-eviction; contract tests cover all four sync tables) — 158/158 targeted tests pass; the gaps are exactly the untested recovery paths plus UI reactivity.
Journey coverage: login/attendance/grades/offline-sync/role-dispatch covered; messaging-send partial; **timetable and the parent M-Pesa payment chain have no flow-level test** (payment is the highest-risk untested journey).
