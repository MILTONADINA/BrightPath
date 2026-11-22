# Native offline sync implementation matrix

This is a source inventory, not release admission. Paths are repository-root
relative. A test path below means a test exists; execution receipts must be
reported separately. No session-custody or credential implementation is changed.

## Requirements and scope

- `CLAUDE.md:108-114`: Drift, generated allowlisted records, durable intent,
  explicit conflict/indeterminate state and custody-aware quarantine/purge;
  arbitrary HTTP mutation queues are forbidden.
- `docs/architecture/NATIVE_APP_ARCHITECTURE.md:123-171`: generated mobile
  contracts, generated retry policy and no arbitrary request serialization.
- `docs/architecture/NATIVE_APP_ARCHITECTURE.md:237-305`: scoped atomic intent
  retention, ordered dispatch, explicit outcomes and committed-effect evidence.
- `docs/architecture/specs/API_DESIGN_SPEC.md:467-549`: OpenAPI is route/DTO
  authority; distinct stable intent/operation/key, sequence/dependencies,
  indeterminate reconciliation, conflict preservation and custody tests.
- `features/feature-01-academic-publication.md:133-148`: deliberate learner
  marks, roster conflicts and complete roster reconciliation, never defaults.
- `features/feature-01-academic-publication.md:210-212`: first profile is
  online-only; native offline behavior does not activate that profile.
- `features/feature-31-record-boundaries.md:100-102`: complete reviewed
  aggregate, bound key, roster/policy versions, sole server effect or explicit
  conflict/rejection/reconcilable indeterminate state.
- `features/feature-31-record-boundaries.md:152`: native offline admission is
  post-launch. `features/feature-27-offline-boundaries.md:61-67` requires exact
  per-operation admission rather than installation enabling offline effects.

## Existing storage and dispatch mechanisms

| Concern | Source evidence | Current limitation |
| --- | --- | --- |
| Production Drift queue | `apps/flutter/lib/core/database/offline_operation_records_table.dart:17-74`; `apps/flutter/lib/core/database/app_database.dart:30-99` | Durable records have explicit queued/syncing/conflict/indeterminate/attention states; the catalogue is not generated. |
| Queue persistence | `apps/flutter/lib/core/offline/sync_queue_drift_store.dart:22-46,91-103,145-156` | Typed builder rejects unknown operations/fields before the transaction; no profile is enabled by this inventory. |
| Working catalogue | `apps/flutter/lib/core/offline/native_operation_catalogue.dart:9-24,45-88`; `apps/flutter/lib/core/offline/offline_record_schema.dart:43-144` | Working labels and handwritten field schemas are explicitly transitional, not generated operation records. |
| Separate typed outbox abstraction | `apps/flutter/lib/offline/operation_outbox_table.dart:12`; `apps/flutter/lib/offline/typed_outbox_store.dart:78-147` | The production AppDatabase table list at `apps/flutter/lib/core/database/app_database.dart:30-49` does not register OperationOutbox. Do not assume this abstraction is the active durable queue. |
| Feature 57 intent storage | `apps/flutter/lib/core/offline/intent/offline_partition_tables.dart:12`; `apps/flutter/lib/core/offline/intent/intent_store.dart:25-101,119-165` | Atomic sealed intent storage and attention stream exist. The author accepts only its closed handwritten catalogue. |
| Feature 57 allowlist/transport | `apps/flutter/lib/core/offline/intent/intent_catalogue.dart:3-12,56-112`; `apps/flutter/lib/core/offline/intent/intent_transport.dart:37-45,60-77` | Explicit stopgap handwritten sync transport; not generated configured-session commits. |
| Dispatch | `apps/flutter/lib/core/offline/sync_service.dart:105-191`; `apps/flutter/lib/core/offline/intent/intent_dispatcher.dart:59-135` | Legacy queue, typed drain and intent dispatcher coexist; do not introduce another sync authority. |
| Conflict and uncertainty | `apps/flutter/lib/core/offline/typed_operation_record.dart:17-44`; `apps/flutter/lib/offline/typed_outbox_sender.dart:62-78,112-146` | Typed lifecycle exists, but HTTP 2xx alone currently becomes done in this sender. That is not proof of the attendance effect receipt. |
| Existing conflict UI | `apps/flutter/lib/shared/widgets/sync_status_indicator.dart:32-40,93-100`; `apps/flutter/lib/core/offline/intent/intent_store.dart:153-165` | Legacy conflicts have an actionable badge; the attention stream is not itself proof of configured-session widget wiring. |
| Custody quarantine | `apps/flutter/lib/core/offline/sync_queue_drift_store.dart:58-88,121-130` | Invalid rows are counted and dropped on re-persistence; unadmitted/unbound waiting rows become held attention, not automatic replay. |
| Sign-out purge | `apps/flutter/lib/core/auth/auth_sign_out.dart:59-84`; `apps/flutter/lib/core/offline/sync_queue_drift_store.dart:114-119` | Existing owner queue purge is conditional on the logout discard decision. It is not evidence that all three storage models are purged. No custody changes are authorized here. |
| Default release controls | `apps/flutter/lib/core/offline/intent/intent_providers.dart:16-26` | Native intent gate is disabled and payload sealer refuses by default; do not bypass these controls to demonstrate a save. |

## Per-operation inventory

All rows below are implementation inventory, not activated offline journeys.
The production native working catalogue has eight labels, not canonical generated
operation IDs (`native_operation_catalogue.dart:15-24`).

| Working label | Built today | Existing test evidence / remaining gap |
| --- | --- | --- |
| `attendance.capture.commit` | Legacy attendance-record shape (`offline_record_schema.dart:49-57`); configured-session helper separately exists (`sync_attendance_commit.dart:60-119`). | `apps/flutter/test/core/offline/fr_005_offline_operation_records_test.dart:67-225` covers persistence, arbitrary-mutation refusal, states and owner purge. `apps/flutter/test/features/attendance/FR-006_test.dart:110-265` covers aggregate intent, lost reply and roster conflict. These do not prove generated durable configured-session replay. |
| `grade.entry.record` | Handwritten record fields (`offline_record_schema.dart:58-76`); generated grades endpoint already in mobile slice. | Generic store tests above are not per-operation generated replay proof; not verified as complete here. |
| `clinic.visit.record` | Handwritten schema (`offline_record_schema.dart:77-93`); legacy create dispatch (`legacy_replay_gate.dart:75-77`). | Not generated mobile replay proof. Feature 57 explicitly excludes clinic writes (`intent_catalogue.dart:53-55`); listing a legacy schema is not admission. |
| `security.round.record` | Handwritten fields (`offline_record_schema.dart:94-97`), typed legacy path (`legacy_replay_gate.dart:71-73`). | Not verified as generated mobile replay. |
| `security.incident.report` | Handwritten action schema (`offline_record_schema.dart:98-109`). | Not verified as generated mobile replay. |
| `messaging.conversation.start` | Handwritten action schema (`offline_record_schema.dart:110-116`). | Not verified as generated mobile replay. |
| `messaging.message.send` | Handwritten schema (`offline_record_schema.dart:117-125`); message replay dispatch (`legacy_replay_gate.dart:70`). | `apps/flutter/test/features/messaging/data/message_offline_queue_test.dart` exists; not executed for this task and not evidence of generated replay. |
| `file.upload.transfer` | Transfer/checkpoint fields (`offline_record_schema.dart:126-143`); upload replay dispatch (`legacy_replay_gate.dart:69`). | Not verified as generated mobile replay; exact authorized byte-capability contract still governs transfers. |

The separate Feature 57 enum additionally names `attendance_records.upsert`,
`grades.upsert`, `security_rounds.upsert`, `attendance_records.delete`,
`grades.delete`, `security_rounds.delete`, `students.delete`, `classes.delete`
(`intent_catalogue.dart:56-112`). These are handwritten sync-intent IDs, not
aliases for configured-session attendance commit. They cannot silently replace
that aggregate's protocol. This task does not claim any of them are generated
or fully verified.

## Canonical attendance projection added in this change

`scripts/mobile-dart-sdk/extract-mobile-openapi.mjs` now projects only
`AttendanceConfiguredCommitController_commit` at
`/attendance/configured-sessions/{id}/commits`, with its transitive canonical
request schemas and bearer security. The pinned generator produces
`packages/dart-sdk/mobile/lib/src/api/attendance_api.dart:41` and
`packages/dart-sdk/mobile/lib/src/model/commit_configured_session_dto.dart:20-42`.
Extractor tests assert canonical-operation equality and refuse changed operation
identity or removed authentication. No generated file is hand-edited.

## Blocking contract gap and open questions

1. The canonical attendance commit `201` has a description but no response
   schema/content. Generation therefore returns `Future<Response<void>>` at
   `packages/dart-sdk/mobile/lib/src/api/attendance_api.dart:41`. It cannot
   expose a generated `effect_id`/committed-versus-indeterminate receipt. The
   existing handwritten commit helper explicitly requires `effect_id`
   (`attendance_configured_aggregate_commit.dart:98-112`). HTTP status alone
   cannot retire an intent (`API_DESIGN_SPEC.md:487-492`). Which canonical
   response DTO and reconciliation/status operation should be published?
   Backend/OpenAPI source edits are outside this worker's allowed paths.
2. The canonical operation declares no Idempotency-Key header parameter.
   Which canonical generated header binding/retry policy is approved for this
   aggregate? Passing arbitrary extra headers is not a generated policy.
3. Which canonical operation catalogue ID binds the generated HTTP operation
   to an admitted native offline profile? Existing working labels explicitly
   await assignment; an OpenAPI operationId is not silently a product
   catalogue identity.
4. Which existing storage model is the approved destination for configured
   aggregate commits, and how are its discard/quarantine rules bound to the
   one sign-out flow without editing pending session custody? Current
   architecture forbids creating a parallel sync engine to avoid this issue.
5. Queue/cache bounds, retention and low-end-device/adverse-network evidence
   must be supplied by an approved profile. This inventory supplies none and
   does not enable offline attendance or claim release readiness.

Step 2 remains blocked on the generated receipt/reconciliation contract; no
HTTP-success-only replay or guessed generated DTO is substituted.
