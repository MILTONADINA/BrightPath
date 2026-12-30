# Flutter residual findings: rows 49a, 51, 53 (2026-11-29)

Source: `docs/evidence/triage-open-findings-b-20261129.json` (triage clone). Tree:
the assembled Flutter batch. All paths are repository-relative.

## Row 49a: iOS bundles GoogleService-Info.plist while push is not admitted

Still true: yes. `apps/flutter/ios/Runner.xcodeproj/project.pbxproj` had 4 lines
naming `GoogleService-Info.plist` (file reference, group child, build file, and an
entry in the Runner Resources build phase). No plist is in the tree, so the
project referenced a Resource that did not exist, and an admitted-looking
config would have been bundled for a build where
`PushProviderAdmission.current.admitted` is false.

Clause: NEW-CLAUSE (no `INV-*` clause covers push-provider admission; the rule
lives in `ios/Runner/Info.plist:28` and ADR-012 D1 / OWNER-PROVIDER-001).
General text for the CTO: "While no push provider is admitted for the build
profile, no build artifact input MUST carry that provider's client configuration:
the iOS tree holds no `GoogleService-Info.plist` and the Xcode project has no
reference to it." Nearest existing: INV-SEC-022 (custody design not accepted
without evidence); it does not name push.

Test (first, failed): `apps/flutter/test/integration/ios_firebase_resource_gate_test.dart`,
"the repository ios tree passes for the build admission" failed with
`project.pbxproj references GoogleService-Info.plist (4 lines)`. Other cases:
a fixture plist fails, a fixture Resources entry fails, an admitted profile
passes, a missing project file is a problem (not a silent pass). The check is
`apps/flutter/test/integration/ios_firebase_resource_check.dart`; it is
collected by `flutter test`, so the Flutter test run executes it. No new gate script was added: a new `ci-local-gates.sh` gate needs a
clause id (reserved by the CTO) under `check-spec-traceability.mjs`.

Fix: the 4 pbxproj lines removed. Not changed: `PushProviderGate` API,
`push_provider_gate_test.dart`, no plist added, `ios/Runner/.gitignore` untouched.

Siblings swept: `AppDelegate.swift` has no `FirebaseApp.configure` (already
asserted by `ios_native_configuration_test.dart`); `Info.plist` auto-init is
false. Android `google-services` handling is in `android/app/FIREBASE_CONFIG_NOTES.md`
and was not part of this row.

Mutation: pbxproj restored from HEAD, the repository case fails
(`00:00 +4 -1: Some tests failed.`); fix restored, `00:00 +5: All tests passed!`.

Wire-shape changes: none.

Open question: when push is admitted, the owner must re-add the plist and its
Resources entry in the same reviewed change as the profile value; the check
returns no problem for an admitted profile.

## Row 51: Flutter send path offered attachmentUrl

Still true: yes. `messages_repository.dart`, `conversation_messages_send.dart`,
`conversation_messages_controller.dart`, `message_offline_queue.dart`,
`message_replay_dispatch.dart`, `message_mappers.dart`, the queue schema
`offline_record_schema.dart` (`messageSend` optional `attachmentUrl`) and the
chat-image write-back in `file_upload_reconciler.dart` (the one path that really
carried an attachment) all sent `attachmentUrl`. The server refuses it
(`CreateMessageDto.attachmentUrl` "Deprecated and refused (feature-09 FR-025)").

Clause: NEW-CLAUSE (feature-level; `features/feature-09-communication-moderation.md:100`).
General text: "A chat attachment MUST be identified on send by the id of a
confirmed file from the file lifecycle; a URL MUST NOT be sent and a queued
intent carrying one MUST be retained but never replayed." Related: INV-STORAGE-003.

Tests: `apps/flutter/test/features/messaging/attachment_file_id_send_test.dart`
(4 tests): reserve, transfer, confirm, then one `POST /messages` holding
`attachmentFileId` of the confirmed file and no `attachmentUrl` key (real
`FileUploadService` and `FileUploadReconciler`); the repository sends
`attachmentFileId` only; a text send has neither key; a queued legacy intent
with `attachmentUrl` is quarantined and never sent while a file-id intent behind
it replays. First run failed (compile: no `attachmentFileId` parameter).
Existing tests that asserted the URL on the request side were changed to the
file-id equivalent, none deleted; display-side `Message.attachmentUrl` tests are
unchanged.

Fix: `MessagesRepository.sendMessage`, the controller, the offline enqueue and
replay take `attachmentFileId`; `buildOptimisticMessage` no longer takes a URL (a
pending bubble holds none); reconciler sends `result.fileId`; schema admits
`attachmentFileId`, not `attachmentUrl`; new `LegacyAttachmentUrlIntent`
(`lib/core/offline/legacy_attachment_url_intent.dart`) is thrown by the replay
dispatch before any request, and `handleSyncReplayError` quarantines the row
(retained under its owner, payload kept).
`Message.attachmentUrl` stays as a display-only value from the server read.

Siblings swept: `conversation_messages_controller.dart` and all optimistic /
queue rebuild paths (`queuedMessagesForConversation`) no longer read a queued URL;
the integration_test stub and test fakes follow the new signature.
Not changed, listed for the owner: the avatar write-back
(`_reconcileAvatar` sends `avatar_url: result.fileUrl`) is a profile field,
not a chat attachment, and is outside this row; `apps/portal/src/lib/api/conversationTypes.ts:28`
(portal client, not an allowed path here).

Mutation: reconciler back to `'attachmentUrl': result.fileUrl` and the legacy
guard removed: `00:01 +2 -2: Some tests failed.` (the lifecycle and quarantine
tests); restored: `00:00 +4: All tests passed!`.

Wire-shape changes: Flutter `POST /messages` body key `attachmentUrl` removed,
`attachmentFileId` added (both already in `CreateMessageDto`; no backend or SDK
change). Queued offline record `messages` field `attachmentUrl` replaced by
`attachmentFileId`.

Open question: none blocking. A quarantined legacy intent has no in-app
resolution beyond the existing quarantine surface; the user's text is retained.

## Row 53: native logout port not wired

Still true: no, already fixed on this tree. `nativeLogoutPortProvider`
(`apps/flutter/lib/core/auth/auth_sign_out.dart:37`) returns
`UnbuiltNativeLogoutPort` when `activationEnabled` is false and otherwise
`GeneratedNativeSessionPort` on the shared authenticated `ApiClient` Dio
(introduced by `57738d2813`, hardened by `ee565ccc93`). `HttpNativeLogoutPort` is not the production port here; the sign-in ceremony
(`auth_service.dart:92`, `gatedPrimaryAuthentication`) binds through it.
Proving tests, run here, unchanged:
`test/core/auth/adr012_native_session_wiring_verification_test.dart`, groups
"ADR-012 4.5 production port selection" (off kill switch: unbuilt port, no HTTP;
forced on: generated port on the shared Dio) and "a logout while a real provider
refresh is in flight sends one logout" (one POST to
`/api/v1/auth/native/session/logout`).

Clause: INV-SEC-022 (nearest); ADR-012 7.1. Code change: none. No mutation run
because nothing was changed.
