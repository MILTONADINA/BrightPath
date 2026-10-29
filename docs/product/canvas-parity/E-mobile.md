BrightPath should adapt Canvas Android’s selective downloads, child-scoped parent experience, explicit submission jobs and phone grading—not reproduce its credential storage, permissive caching or external attendance architecture. The most important BrightPath findings are foundational: Drift exists, but the inspected active queue still persists JSON in secure storage; conflict resolution can remove concurrency bases; provider-session persistence coexists with separate token copies; and foreground notifications still display remote content. This is a clean-room, read-only source study, not a runtime or release-readiness assessment. Evidence statements E0–E13 and the bounded missing-symbol searches are quoted verbatim in the final receipt; recommendations, priorities, sizes and proposed interfaces are design judgments, not implementation claims.

| Capability | BrightPath status | Fit | Priority | Size |
|---|---|---|---|---|
| Selective offline downloads and local database | Partial; Drift and backend packs exist, native pack/quota integration not found by bounded search | ADAPT | P1 | L |
| Durable operation queue, retries and conflicts | Partial; domain builders exist, active persistence and conflict policies diverge from required target | ADAPT | P0 | L |
| Push registration, notification privacy and deep links | Partial; registration, rotation callbacks and route allowlist exist | ADAPT | P1 | M |
| Parent child switching and actionable alerts | Partial; guardian relationships and grade card exist, dashboard selector/threshold symbols not found | ADAPT | P1 | L |
| Teacher grading on phones | Exists in source; end-to-end governed offline behavior remains partial | ADAPT | P0 | M |
| Teacher attendance on phones | Exists in source; strengthen custody, reconciliation and conflict boundaries | ADAPT | P0 | M |
| Login, session authority and shared-device recovery | Partial; duplicate token persistence remains | ADAPT | P0 | L |
| Low-bandwidth paging, images and caching | Partial; bounded mechanisms exist, measured budgets are not established here | ADAPT | P1 | M |
| Accessibility of daily and recovery journeys | Partial; specific semantic controls exist, whole-app conformance not established | ADOPT | P0 acceptance criterion | M |

## Scope, evidence and common design contract

Paths below use these aliases, each relative to /Users/milto/Projects/BrightPath-runtime/ext/canvas-android:

- P = libs/pandautils/src/main/java/com/instructure/pandautils
- A = libs/canvas-api-2/src/main/java/com/instructure/canvasapi2
- L = libs/login-api-2/src/main/java/com/instructure/loginapi/login
- T = apps/teacher/src/main/java/com/instructure/teacher
- R = apps/parent/src/main/java/com/instructure/parentapp/features
- S = apps/student/src/main/java/com/instructure/student

BrightPath paths are relative to this clone.

The ownership and safety constraints are sourced at CLAUDE.md:108–119, CLAUDE.md:156–184 and docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md:32–49. The native architecture explicitly identifies itself as a controlled draft at docs/architecture/NATIVE_APP_ARCHITECTURE.md:7–9; native custody approval remains a release prerequisite at apps/flutter/AGENTS.md:17–22. Evidence: E0.

For every proposed design below:

- New school-domain Prisma records carry non-null tenant_id and organization_id referencing the exact same-tenant school leaf, with composite relationship constraints and RLS through new migrations. The backend derives scope and independently predicates tenant, school and resource relationships.
- Existing records without explicit school columns require an approved migration and relationship-derived authorization—not an assumption that tenant_id alone is sufficient.
- NestJS owns OpenAPI and validated DTOs: UUIDs, closed enums, bounded strings/arrays, numeric ranges and rejected unknown properties. List DTOs use cursor pagination with limit ≤100.
- Every proposed effectful POST requires a bound Idempotency-Key and stable intent_id. Ambiguous results reconcile before resend.
- Flutter consumes generated operations. Only individually approved, generated allowlisted operation records may enter Drift; never arbitrary method/URL/header/body requests.
- Portal administration uses MUI. Flutter owns daily phone workflows. Portal/PWA caching requires separate approval.
- All tests below are proposed acceptance tests, not tests run during this study.

Authorization, grant and role lessons are intentionally not repeated; see docs/product/LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md:13 onward.

## 1. Selective offline downloads and local database

1. Canvas behavior

   Course download settings distinguish whole-course selection, individual tab selection and file selection; defaults do not select every tab. The tab catalogue includes learning-content and reference categories, not merely files.

   Evidence: P/room/offline/entities/CourseSyncSettingsEntity.kt:24–65.

   Default sync settings enable automatic daily synchronization on Wi-Fi. Scheduling supports manual work, periodic work, login scheduling and battery-not-low constraints for periodic work.

   Evidence: P/room/offline/facade/SyncSettingsFacade.kt:41–46; P/features/offline/sync/OfflineSyncHelper.kt:40–91,119–143.

   Local Room databases are selected by user ID. The inspected builder permits destructive fallback migration. The download-management UI estimates storage usage; a separate file cache has a 250 MiB capacity. That file-cache limit must not be interpreted as a global offline-course quota.

   Evidence: P/room/offline/OfflineDatabaseProvider.kt:37–50; P/features/offline/offlinecontent/OfflineContentViewModel.kt:451–503; P/utils/filecache/FileCache.kt:30–35. Command evidence: E1.

2. BrightPath today — partial

   Drift schema version 4 includes scoped projections and SyncOperations.

   Evidence: apps/flutter/lib/core/database/app_database.dart:35–86.

   Backend pack management exists, but the inspected list filters by tenant and uses LIMIT 200. This is not evidence of a native, school-isolated, cursor-paginated download experience.

   Evidence: backend/src/offline/offline-packs.service.ts:122–138.

   The bounded native search for offline pack routes, pack types and quota identifiers returned zero matching files. This supports a native integration gap, not a claim that offline packs are absent from the repository. Command evidence: E1 and MISSING-SEARCH native pack/quota.

3. Fit — ADAPT

   Let teachers download a class roster, timetable and authorized grade-entry snapshot; let families download approved child summaries. Make rich learning media optional. Native owns selection and storage management; portal owns pack preparation, publication and policy.

4. Proposed clean-room design

   - Prisma: model approved pack metadata as OfflinePackVersion with tenant_id, organization_id, class_id, term_id, version, manifest_digest, byte_count, published_at and revoked_at. Keep downloaded file paths and local byte accounting in Drift, not server business records.
   - NestJS: evolve GET /lms/offline/packs to cursor pagination and leaf-school/resource authorization; add GET /lms/offline/packs/:id/manifest and idempotent POST /lms/offline/packs/:id/download-reservations.
   - Portal MUI: pack preparation and publication screen showing exact included data classes and estimated size.
   - Flutter: download manager with per-class selection, Wi-Fi preference, byte estimate, progress, last successful refresh and deletion controls.
   - Offline: authorized downloaded reads only. Download preferences may remain local; publication and new byte capabilities require connectivity. Never retain private signed URLs as durable reusable capabilities.
   - Tests: migration interruption, insufficient disk, partial download, checksum mismatch, revoked pack, expired capability, cross-school selection and logout/switch isolation. Protect authored intent from cache eviction.

5. Priority/size — P1, L.

6. Closed-source dependency

   Studio is an integration boundary: discovery leads through an external-tool sessionless launch before Studio metadata and media access.

   Evidence: P/features/offline/sync/StudioSync.kt:83–103,129–149; E1. Treat Studio behavior as a black-box REA candidate. Skip Studio-equivalent video infrastructure for first-term parity.

## 2. Durable operation queue, retries and conflicts

1. Canvas behavior

   The student submission worker loads persisted submission jobs and dispatches explicit submission kinds. Its result handler deletes completed jobs, retries selected network/exception failures while retryCount is below three, does not retry authorization failures, and retains a failed state.

   Evidence: S/mobius/common/ui/SubmissionWorker.kt:110–173,663–759; E2 and E11.

   This is evidence for durable, domain-specific work and visible outcomes. It does not establish server CAS, exactly-once effects or reconciliation after an ambiguous response.

2. BrightPath today — partial, with concrete conformance gaps

   Domain builders exist, and operation states include conflict and indeterminate outcomes. However, the inspected representation uses table/data operations and defaults to lastWriteWins.

   Evidence: apps/flutter/lib/core/offline/sync_operation.dart:5–45,84–106.

   The active manager selects secure-storage JSON persistence and declares a 500-operation capacity; merely having a Drift SyncOperations table does not mean this path uses it.

   Evidence: apps/flutter/lib/core/offline/sync_queue.dart:22–42; apps/flutter/lib/core/offline/sync_queue_persistence.dart:144–157; E13.

   “Keep mine” removes concurrency-base fields and selects client-wins behavior. Foreground processing uses a 30-second timer plus connectivity changes; background work requests a 15-minute connected interval.

   Evidence: apps/flutter/lib/core/offline/sync_queue_conflict_mutations.dart:81–107; apps/flutter/lib/core/offline/sync_service.dart:64–79; apps/flutter/lib/core/offline/background_sync.dart:168–179; E2.

3. Fit — ADAPT

   Adopt durable, explicit operation kinds and visible failure recovery. Do not adopt generic retry or unconditional overwrite semantics. Native owns authored intent and reconciliation UI; portal owns authorized review/correction workflows.

4. Proposed clean-room design

   - Prisma: where required by the approved operation catalogue, use a scoped MobileIntentReceipt containing principal_id, catalogue_operation_id, intent_id, idempotency_key_hash, payload_digest, base_version, outcome, effect_id and retention metadata.
   - Drift: migrate the active queue into typed records with principal, tenant, leaf school, session/profile generation, dependency order, lease, attempt classification and durable reconciliation identity.
   - NestJS: generated operation-specific POST endpoints plus authenticated GET /mobile/intents/:intentId/outcome. Paginate any receipt/review list at ≤100.
   - Portal MUI: restricted conflict/correction review, not a universal “force overwrite” console.
   - Flutter: separate pending, rejected, conflicted and indeterminate states. Preserve authored values alongside current server state; a correction creates a newly reviewed version-bound intent.
   - Offline: queue only exact profile-approved operations. Unknown kinds, generic HTTP material and changed-owner records must fail before persistence or dispatch.
   - Tests: kill before send, after send/before reply and after commit; concurrent foreground/background claims; lost acknowledgement; duplicate delivery; queue saturation; clock rollback; revocation; schema upgrades; conflicting edits. Prove one logical effect and no silent intent loss.

5. Priority/size — P0, L.

6. Closed-source dependency

   The inspected submission-job mechanism is available in source. Studio submission is a separate integration concern; no external service is needed to adopt durable-intent behavior.

## 3. Push registration, notification privacy and deep links

1. Canvas behavior

   FCM registration uses Canvas communication channels. Token changes schedule registration. Received pushes are stored and displayed; tap intents carry HTML_URL and use immutable pending-intent flags.

   Evidence: P/services/PushNotificationRegistrationWorker.kt:42–62; P/receivers/PushExternalReceiver.kt:39–51,93–107,134–147; E3.

2. BrightPath today — partial

   Device-token registration and refresh callbacks exist. Pushes wake the durable event feed, and routing applies a feature-prefix allowlist. Nevertheless, foreground notifications still display the remote title/body.

   Evidence: apps/flutter/lib/core/notifications/push_notification_service.dart:80–117,143–150; apps/flutter/lib/core/notifications/notification_router.dart:86–93; E3.

   This is a specific gap against the opaque-hint target, not evidence that all push authorization paths are unsafe.

3. Fit — ADAPT

   Adopt token lifecycle management and meaningful destinations. On shared phones, notification privacy takes precedence over displaying grades, balances or message bodies on a lock screen. Native owns notifications; portal owns delivery policy and support administration.

4. Proposed clean-room design

   - Prisma: MobilePushBinding with tenant_id, organization_id, principal_id, installation_ref, platform, app_build, encrypted_token, token_hash, session_generation, consent_state and deactivated_at.
   - NestJS: harden POST /notifications/device-token and add idempotent rotation/deactivation operations; GET /mobile/events supplies an authorized cursor feed with limit ≤100.
   - Portal MUI: redacted binding health and revocation controls; never display raw push tokens.
   - Flutter: permission explanation, minimal notification presentation and one common navigation-intent resolver for push taps and verified app links.
   - Offline: persist at most a bounded opaque wake hint. No business mutation, protected-content display or cursor advancement before authenticated reconciliation.
   - Tests: denied permission, repeated registration, token rotation, late callbacks after logout, reinstall, malformed/double-encoded links, wrong principal/school, revoked child relationship, duplicate hints and lost feed responses.

5. Priority/size — P1, M.

6. Closed-source dependency

   FCM delivery is an external provider boundary visible at P/services/PushNotificationRegistrationWorker.kt:42. Source inspection can establish client behavior, not provider delivery guarantees. No additional Instructure product is needed for the recommended design.

## 4. Parent child switching and actionable alerts

1. Canvas behavior

   A shared selected-student holder publishes changes. The alerts view reloads thresholds and alerts for that child. Settings cover grade thresholds, missing assignments and announcements, with low/high bounds. Alerts support read, dismiss and undo transitions.

   Evidence: R/dashboard/SelectedStudentHolder.kt:37–50; R/alerts/list/AlertsViewModel.kt:81–105,162–211; R/alerts/settings/AlertSettingsScreen.kt:195–235; E4.

2. BrightPath today — partial

   student_guardians models guardian relationships and custody metadata. The parent dashboard derives a compact grade card from the grades feed; its notification button routes to messages.

   Evidence: backend/prisma/schema.prisma:4566–4583; apps/flutter/lib/features/dashboard/providers/parent_dashboard_provider.dart:29–46; apps/flutter/lib/features/dashboard/screens/parent_home_screen.dart:37–40.

   The bounded dashboard search found no child-switcher or alert-threshold symbols. This is not a repository-wide claim that guardian access or notifications are missing. Evidence: E4 and MISSING-SEARCH parent dashboard child/threshold.

3. Fit — ADAPT

   Child switching has immediate value for families with several learners, including children at different schools. Begin with attendance exceptions and published-result notices; defer elaborate percentage thresholds until term-based grading and TVET competency semantics are approved. Native owns daily child selection and alerts; portal owns relationship administration and school alert policy.

4. Proposed clean-room design

   - Prisma: retain student_guardians as relationship input and strengthen approved school-scope constraints. Add GuardianAlertPreference and GuardianAlertState with tenant_id, organization_id, guardian_id, student_id, kind, policy_version, threshold where applicable, and read/dismiss versions.
   - NestJS: GET /me/children, GET /students/:id/guardian-summary, GET /students/:id/alerts, POST /students/:id/alert-preferences and POST /alerts/:id/transitions. All lists ≤100; all POSTs validated and idempotent.
   - Portal MUI: custody-aware relationship management and school policy editor.
   - Flutter: clearly labelled child picker; every grade, attendance and alert request/cache key includes the selected child and exact school. Switching cancels or fences stale requests.
   - Offline: switch only among already-authorized, profile-approved cached child projections. Do not add a child, extend custody or alter authority offline. Read/dismiss intents may queue only if individually allowlisted.
   - Tests: siblings in one school, children in different schools, custody removal, delayed response from the previous child, threshold boundaries, unpublished results, duplicate alert events and shared-phone logout.

5. Priority/size — P1, L; threshold customization can follow at P2.

6. Closed-source dependency

   The inspected selection and alert presentation are source-visible. This study does not establish server alert-generation timing or delivery guarantees; observe those separately if exact Canvas behavior matters.

## 5. Teacher grading on phones

1. Canvas behavior

   Phone grading distinguishes student and group assignees and separate excused versus graded updates. The inspected presenter reports errors and invalidates related assignment caches after an update.

   Evidence: T/presenters/SpeedGraderGradePresenter.kt:46–68,103–109; E5.

2. BrightPath today — exists, with partial governed offline conformance

   Native grade entry already includes online versioned saves, offline save paths, term context and base_updated_at payloads. Prisma stores marks as Decimal(6,2), max_marks as Int and verification metadata.

   Evidence: apps/flutter/lib/features/grades/providers/grade_entry_notifier_save.dart:94–139,159–176; backend/prisma/schema.prisma:2339–2358; E5.

   The shared queue findings in section 2 prevent treating those paths as proof of completed offline conformance.

3. Fit — ADAPT

   Prioritize reliable numeric and approved competency entry, not the full SpeedGrader feature set. Native owns classroom entry; portal owns dense assessment setup, moderation, approval and publication.

4. Proposed clean-room design

   - Prisma: evolve grades rather than create a parallel gradebook. Add approved leaf-school/version bindings and append-only GradeCorrection records with tenant_id, organization_id, grade_id, prior_version, proposed_value, reason and actor.
   - NestJS: GET /assessments/:id/grade-entry with cursor pages ≤100; POST /assessments/:id/grade-intents; POST /grades/:id/corrections. Validate decimal precision, maximum marks, term state and grading-scheme membership.
   - Portal MUI: assessment/moderation grid with separation-of-duty controls.
   - Flutter: compact roster entry, localized decimal input, unsaved/pending status and row-specific error recovery.
   - Offline: only approved grade-entry intents against downloaded assessment/scale versions. Approval and publication remain online unless separately specified and authorized.
   - Tests: fractional marks, invalid maxima, changed scale, closed term, stale base, two teachers, publication restrictions, lost replies and committed grades whose replacement version cannot yet be retrieved.

5. Priority/size — P0, M, after shared queue/session prerequisites.

6. Closed-source dependency

   Basic grading in the inspected presenter uses submission APIs, not a New Quizzes or Studio implementation. Do not infer parity with those products from this source.

## 6. Teacher attendance on phones

1. Canvas behavior

   The inspected attendance API targets Roll Call. It reads by section/date using CSRF and cookie credentials. Unmarked records are created; existing marked records are updated; returning an existing record to unmarked deletes its status.

   Evidence: A/apis/AttendanceAPI.kt:38–68,104–125; E6.

2. BrightPath today — exists, with shared infrastructure gaps

   Native attendance constructs owner-stamped offline class/date operations carrying a concurrency base. attendance_records has a unique tenant/class/date key.

   Evidence: apps/flutter/lib/features/attendance/screens/attendance_offline_save.dart:9–60; backend/prisma/schema.prisma:892–908; E6.

3. Fit — ADAPT

   Use BrightPath’s own attendance domain, not an external LTI attendance dependency. Native owns daily marking. Portal owns corrections, review and reports.

4. Proposed clean-room design

   - Prisma: retain attendance_records and attendance_entries; add approved exact leaf-school bindings and explicit version/correction metadata. Keep school-local dates as dates, not device-midnight timestamps.
   - NestJS: GET /classes/:id/attendance-roster with limit ≤100 and POST /classes/:id/attendance-intents. Validate roster membership, date/term policy, allowed statuses, payload bounds and base version.
   - Portal MUI: register review and audited correction screen.
   - Flutter: large roster controls, explicit unmarked state, outstanding-count summary and honest pending/server-confirmed feedback.
   - Offline: queue only approved attendance intents from an authorized cached roster. Never silently mark unloaded pupils or translate “not marked” into “absent.”
   - Tests: school timezone/date boundary, incomplete roster pages, duplicate class/date intent, pupil transfer, stale correction, concurrent teachers, full queue and lost acknowledgement.

5. Priority/size — P0, M.

6. Closed-source dependency

   Roll Call’s service boundary is explicit at A/apis/AttendanceAPI.kt:38–68. Its internal server rules are outside this client source. Treat server behavior as a black-box REA candidate, not as a source-derived specification.

## 7. Login, session authority and shared-device recovery

1. Canvas behavior

   Login constructs domain-specific OAuth authorization-code requests with optional authentication-provider selection. A token-refresh result for a different user is rejected. Existing-session checks have a feature-dependent offline path, policy handling and deferred token-check bookkeeping.

   Evidence: L/activities/BaseLoginSignInActivity.kt:460–554; L/viewmodel/LoginViewModel.kt:64–82,133–140; E7 and E12.

2. BrightPath today — partial

   BrightPath has generation-fenced identity hydration and a secure provider-session adapter. It also separately writes access_token and refresh_token, creating an additional persisted representation.

   Evidence: apps/flutter/lib/core/auth/auth_service.dart:83–127; apps/flutter/lib/core/auth/secure_supabase_local_storage.dart:43–55; apps/flutter/lib/core/auth/auth_token_store.dart:15–21.

   The inspected read-cache wipe preserves sync_operations and catches wipe failures.

   Evidence: apps/flutter/lib/core/auth/auth_offline_wipe.dart:25–40; E7. This warrants custody-focused recovery review; it is not proof that a cross-user disclosure occurred.

3. Fit — ADAPT

   Adopt explicit account identity and changed-user rejection. Keep BrightPath’s required single native session authority; do not reproduce Canvas’s session implementation. Native owns provider ceremonies and local custody. Portal uses its separate BFF session contract.

4. Proposed clean-room design

   - Prisma: if needed for approved recovery, NativeSessionBinding contains tenant_id, organization_id, principal_id, installation_ref, session_generation, revoked_at and recovery status—never provider credentials.
   - NestJS: GET /me/mobile-context; idempotent POST /mobile/session-bindings and POST /mobile/session-bindings/:id/revoke. Auth DTOs must not let callers choose authoritative principal or scope.
   - Portal MUI: operator-approved session revocation/support view with redacted state.
   - Flutter: one authority and one platform-backed provider-session representation; locked-storage recovery; explicit pending remote revocation; no prior-principal display while cleanup is incomplete.
   - Offline: cached, bounded authority may support only approved local journeys. First login, new school binding and provider recovery require connectivity. Preserve unacknowledged intent under inaccessible custody rather than erase it.
   - Tests: concurrent refresh, user change during hydration, revoked session, locked Keystore/Keychain, device restore, process death, cleanup failure, offline logout and next-principal isolation.

5. Priority/size — P0, L.

6. Closed-source dependency

   Identity-provider ceremonies are external boundaries. The client source is evidence of request and recovery behavior, not proof of provider security or availability.

## 8. Low-bandwidth paging, images and caching

1. Canvas behavior

   REST requests support configurable per_page values. The inspected REST cache has a 20 MiB capacity, and its response interceptor sets GET freshness/staleness headers. Circular images use Glide with a target view; that does not prove server-side thumbnail byte reduction.

   Evidence: A/RequestInterceptor.kt:78–84; A/CanvasRestAdapter.kt:268; A/ResponseInterceptor.kt:30–59; P/utils/ViewExtensions.kt:848–879; E8.

2. BrightPath today — partial

   Image handling requests dimensions at twice widget size, rewrites matching storage URLs with quality=80 and maintains a 50-entry image-provider LRU. Timetable retrieval uses pages of 100 and a 5,000-row materialization ceiling.

   Evidence: apps/flutter/lib/core/performance/image_optimizer.dart:57–61; apps/flutter/lib/core/performance/image_optimizer_cache.dart:14–22,33–56; apps/flutter/lib/features/timetable/providers/timetable_page_loader.dart:3–4; E8.

   Entry counts and URL parameters are not measured byte, decoded-memory or network-budget evidence.

3. Fit — ADAPT

   Adopt bounded paging and deliberate media loading. Skip broad cacheability assumptions and fixed Canvas cache budgets. Native owns data-saving preferences; portal owns content preparation and approved media variants.

4. Proposed clean-room design

   - Prisma: reuse the approved media domain, adding MediaVariant metadata where necessary: tenant_id, organization_id, media_id, variant, byte_count, dimensions, digest and revocation/version metadata.
   - NestJS: GET /media/:id/variants and idempotent POST /media/:id/read-capabilities. All business lists use validated cursors and limit ≤100.
   - Portal MUI: upload-size feedback and text/document alternatives.
   - Flutter: data-saving mode, text-first screens, deliberate media downloads, bounded decoded-image memory and visible continuation controls.
   - Offline: only approved scoped projections and media bytes. Never extend authority by reusing expired signed URLs, and never evict unsent intent to make cache room.
   - Tests: metered network, capped bandwidth, intermittent responses, large rosters, duplicate/repeated cursors, expired capabilities, image decode pressure and principal-switch cache invalidation. Measure actual bytes and memory on the selected obtainable low-end Android device.

5. Priority/size — P1, M.

6. Closed-source dependency

   The inspected paging/cache mechanisms are source-visible. Storage transforms and byte delivery remain provider boundaries; URL rewriting alone is not their conformance proof.

## 9. Accessibility of daily and recovery journeys

1. Canvas behavior

   Download storage information has an accessibility description. Conversation avatars become accessibility actions only when the avatar is actionable.

   Evidence: P/features/offline/offlinecontent/OfflineContentViewModel.kt:451–472; P/utils/ProfileUtils.kt:107–133; E9.

2. BrightPath today — partial

   Conflict controls use a wrapping layout, explicit button semantics and disabled busy states.

   Evidence: apps/flutter/lib/shared/widgets/sync_conflict_row.dart:37–87; E9. These controls do not establish whole-app accessibility conformance.

3. Fit — ADOPT

   Adopt meaningful semantics and actionability rules on every surface. Attendance, grades, child selection and recovery must remain usable without relying solely on color or precise touch.

4. Proposed clean-room design

   - Prisma: no new school business model solely for accessibility. Prefer OS accessibility settings; if a server-synced presentation preference is approved, scope its preference row by tenant_id, organization_id and principal_id without storing inferred disability information.
   - NestJS: no extra endpoint is required for OS-derived settings. Optional preference synchronization uses a validated, idempotent POST /me/presentation-preferences; any supported-values list is bounded.
   - Portal MUI: labelled fields, keyboard navigation, focus-managed dialogs and accessible validation.
   - Flutter: coherent TalkBack/VoiceOver order, scalable text, sufficiently large controls, reduced-motion support and accessible pending/conflict/recovery announcements.
   - Offline: accessibility continues locally; a screen reader must not require connectivity. Preference changes remain local unless a specific synchronization operation is allowlisted.
   - Tests: semantic-tree assertions plus real-device TalkBack/VoiceOver runs; large text, RTL, long translations, contrast, switch access and recovery while offline. Verify that spoken summaries do not leak another principal’s data.

5. Priority/size — P0 acceptance criterion across enabled journeys, M cross-cutting work.

6. Closed-source dependency

   No additional Instructure service is required for these source-visible behaviors. Runtime assistive-technology checks remain necessary.

## Top 5 to build next

Ranked recommendations for the value and safety of an African school’s first term—not an authorization to activate native release:

1. Single native session authority and shared-device custody. Resolve duplicate persisted credentials and prove safe logout, restore and next-principal isolation.
2. Typed Drift operation records and reconciliation. Replace the inspected active JSON queue path; preserve intent through crashes and replace unconditional conflict overwrite with version-bound correction.
3. Reliable offline attendance. Complete downloaded roster → durable intent → authoritative acknowledgement, including school-local dates and conflict recovery.
4. Reliable term-based grade entry. Complete versioned offline saves, localized numeric entry, moderation boundaries and publication-safe parent viewing.
5. Child-scoped parent home and essential alerts. Add safe switching before richer thresholds; prioritize attendance exceptions and published-result notices with private push hints.

Accessibility and measured adverse-network behavior should be acceptance conditions for all five, not later feature phases.

```json
{
  "status": "done",
  "summary": "Completed a bounded read-only clean-room mobile parity study. Recommendations are proposals, not implementation or release claims. No application tests or Canvas code were executed.",
  "claims": [
    {
      "kind": "fact",
      "claim": "The report follows native/portal ownership, allowlisted offline operations and exact leaf-school scope; native architecture and custody approval are not release evidence.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E0 | Native owns daily phone workflows; portal owns administration; typed allowlisted offline operations and exact tenant/leaf-school scope are required; native architecture is a controlled draft and native release custody approval remains pending; grants lessons are already documented."
    },
    {
      "kind": "finding",
      "claim": "Selective-download foundations exist, but BrightPath backend pack listing is not evidence of native pack parity.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E1 | Canvas: selectable course tabs/files, per-user Room, daily Wi-Fi-only auto-sync defaults, battery-aware periodic work and login scheduling, storage estimates, separate 250 MiB file cache; Studio crosses LTI. BrightPath: Drift schema v4 and backend pack list exist; list uses tenant predicate and LIMIT 200."
    },
    {
      "kind": "finding",
      "claim": "The inspected BrightPath queue and conflict paths diverge from the typed Drift and version-bound target.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E2 | Canvas persists submission jobs and dispatches explicit submission kinds. BrightPath has domain payload builders and conflict/indeterminate states, but the inspected queue persists JSON in secure storage, uses table/data operations and defaults to lastWriteWins; keep-mine removes base versions; foreground uses 30-second polling plus connectivity and background requests 15-minute connected work."
    },
    {
      "kind": "finding",
      "claim": "Push registration and routing exist, but foreground display still consumes remote notification content.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E3 | Canvas registers FCM through communication channels, schedules on token rotation, stores/displays pushes and carries HTML_URL in immutable tap intents. BrightPath registers and refreshes device tokens, wakes its event feed and allowlists route prefixes, but foreground display still uses remote notification title/body."
    },
    {
      "kind": "fact",
      "claim": "Canvas provides a child-scoped alert experience; BrightPath has guardian relationships and a parent grade card.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E4 | Canvas publishes selected-child changes and reloads child alerts; alert settings include grade thresholds, missing assignments and announcements, bounded low/high inputs, read/dismiss/undo behavior. BrightPath has student_guardians and a recent-grades parent card; notification button routes to messages."
    },
    {
      "kind": "fact",
      "claim": "BrightPath already contains phone grade-entry and offline-save paths.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E5 | Canvas phone grading distinguishes student/group assignees and excused/graded updates, reports errors and invalidates assignment caches. BrightPath already has term-aware grade entry, online versioned saves, offline save paths and base_updated_at payloads; Prisma marks are Decimal(6,2), max_marks is Int and verification fields exist."
    },
    {
      "kind": "fact",
      "claim": "Canvas attendance crosses the Roll Call boundary; BrightPath has its own offline attendance operations.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E6 | Canvas attendance is a Roll Call service integration with section/date reads, CSRF/cookie credentials, create/update/unmark-delete transitions. BrightPath has owner-stamped offline class/date attendance operations with base versions and a unique tenant/class/date attendance_records key."
    },
    {
      "kind": "finding",
      "claim": "BrightPath has separate token copies alongside provider-session persistence and preserves queued intent during read-cache wiping.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E7 | Canvas has flag-dependent offline existing-session login, online self checks, policy handling and deferred token-check bookkeeping. BrightPath hydrates generation-fenced identity and uses a secure provider-session adapter, but separately stores access_token and refresh_token; read-cache logout wipe preserves sync_operations and catches wipe errors."
    },
    {
      "kind": "fact",
      "claim": "Both clients contain bounded bandwidth/cache mechanisms, without runtime budget proof in this study.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E8 | Canvas has configurable per_page requests, a 20 MiB REST cache, GET freshness/staleness headers and Glide target-based circular images; this does not prove server thumbnail byte reduction. BrightPath has 2x image URL sizing, quality=80 URL rewriting, a 50-entry provider LRU and timetable pages of 100 with a 5000-row materialization ceiling."
    },
    {
      "kind": "fact",
      "claim": "Specific accessibility mechanisms are source-visible, not whole-app conformance.",
      "evidence_command": "python3 -c (source-inspection assertions emitting E0 through E10)",
      "evidence_log_line": "E9 | Canvas exposes storage-chart descriptions and makes conversation-avatar accessibility conditional on actionability. BrightPath conflict controls use wrapping layout, explicit button semantics and busy-state disabling; source inspection alone proves no whole-app accessibility conformance."
    },
    {
      "kind": "finding",
      "claim": "The bounded native pack/quota symbol search found no matching Dart files.",
      "evidence_command": "python3 -c (bounded missing-symbol verification emitting MISSING-SEARCH, E11 through E13 and READ-ONLY)",
      "evidence_log_line": "MISSING-SEARCH | native pack/quota | root=apps/flutter/lib | pattern=offline/packs|sync/offline-pack|OfflinePack|offlinePack|downloadQuota|cacheQuota | matching_files=0"
    },
    {
      "kind": "finding",
      "claim": "The bounded parent dashboard child/threshold symbol search found no matching Dart files.",
      "evidence_command": "python3 -c (bounded missing-symbol verification emitting MISSING-SEARCH, E11 through E13 and READ-ONLY)",
      "evidence_log_line": "MISSING-SEARCH | parent dashboard child/threshold | root=apps/flutter/lib/features/dashboard | pattern=selectedChild|selectedStudent|childSwitcher|ChildSwitcher|AlertThreshold|alert_threshold | matching_files=0"
    },
    {
      "kind": "fact",
      "claim": "Canvas submission retry handling is classified and bounded, but does not establish CAS or ambiguous-effect reconciliation.",
      "evidence_command": "python3 -c (bounded missing-symbol verification emitting MISSING-SEARCH, E11 through E13 and READ-ONLY)",
      "evidence_log_line": "E11 | Canvas submission result handling deletes completed jobs, retries selected network/exception failures while retryCount is below 3, does not retry authorization failures, and retains failed state; this is not evidence of server CAS or ambiguous-effect reconciliation."
    },
    {
      "kind": "fact",
      "claim": "Canvas login supports domain-specific OAuth and changed-user rejection during refresh.",
      "evidence_command": "python3 -c (bounded missing-symbol verification emitting MISSING-SEARCH, E11 through E13 and READ-ONLY)",
      "evidence_log_line": "E12 | Canvas constructs domain-specific OAuth authorization-code login with optional authentication-provider selection and rejects a refresh result for a different user."
    },
    {
      "kind": "finding",
      "claim": "The active BrightPath queue manager selects secure-storage persistence and declares a 500-operation capacity.",
      "evidence_command": "python3 -c (bounded missing-symbol verification emitting MISSING-SEARCH, E11 through E13 and READ-ONLY)",
      "evidence_log_line": "E13 | BrightPath SyncQueueManager selects secure-storage persistence and declares maxQueueSize = 500; the presence of a Drift SyncOperations table does not mean the active queue uses it."
    },
    {
      "kind": "fact",
      "claim": "The repository remained clean and this study did not execute application tests or Canvas code.",
      "evidence_command": "python3 -c (bounded missing-symbol verification emitting MISSING-SEARCH, E11 through E13 and READ-ONLY)",
      "evidence_log_line": "READ-ONLY | tracked/untracked repository status is clean; no application tests or Canvas code were executed."
    }
  ],
  "changed_files": [],
  "commits": [],
  "open_questions": [
    "Which native journeys and data classes will the owner-approved release profile enable?",
    "What exact provider-session representation, device-backup policy and offline authority lease will security approve?",
    "What measured storage, decoded-memory, battery and network budgets should apply to the first cohort?",
    "Does Canvas enforce a global offline-content quota beyond the separate file cache inspected here?",
    "Which Roll Call and Studio behaviors warrant authorized black-box REA observation?",
    "Which parent alert rules are appropriate for term-based results and TVET competency grading?"
  ]
}
```
