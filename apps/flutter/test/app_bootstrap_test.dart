// test/app_bootstrap_test.dart
//
// R6-02 (sibling sweep): `deferredInit` in app_bootstrap.dart built its startup
// foreground 30s-flush SyncService WITHOUT an upload replay. A queued
// `file_uploads` op (enqueued by FileUploadService when offline, with the user
// shown a "will retry when connected" promise) null-crashed on
// `SyncService._executeOperation`'s `_uploadReplay!`. `processQueue` caught it
// generically and called `markFailed`; after maxRetries (5) cycles the op was
// permanently `SyncStatus.failed`, excluded from `pending`, and silently lost.
//
// The fix uses the same upload-replay path the original R6-02 fix established
// for the background isolate: the foreground service is built with
// `uploadReplay: bootstrapUploadReplay(...)`.
//
// These tests pin the contract of `bootstrapUploadReplay` (the helper the fix
// added) and demonstrate the bug they close: WITHOUT the replay, the queued
// `file_uploads` op is burned to `failed`; WITH it, the op drains cleanly.

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/app_bootstrap.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import 'core/offline/sync_service_test_helpers.dart';

/// A queued offline file-upload op, exactly as
/// `FileUploadService._queueForLater` enqueues it. The filePath points at a
/// file that does NOT exist on disk: `FileUploadService.replayQueued` raises
/// [FileUploadNonRetryableException] (cache evicted → unrecoverable) WITHOUT
/// touching the network — deterministic and host-platform-free.
///
/// [retries] seeds the op's retry count so a single failed drain cycle flips it
/// straight to permanent `failed`. When seeded, the timestamp + last-attempt
/// anchor are pushed far into the past so the F-007 backoff window has already
/// elapsed and the op is actually due (deterministic, no waiting).
SyncOperation _uploadOp({String id = 'upload_1', int retries = 0}) =>
    SyncOperation(
      id: id,
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: '/cache/img_$id.jpg',
      tenantId: '',
      data: {'filePath': '/cache/does_not_exist_$id.jpg', 'context': 'message'},
      retries: retries,
      timestamp: retries > 0 ? 0 : null,
      lastAttemptAt: retries > 0 ? 0 : null,
    );

class _ConversationApi extends RecordingApiClient {
  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
      data: <String, dynamic>{'id': 'conversation-server'} as T,
    );
  }
}

void main() {
  group('app_bootstrap — R6-02 upload-replay wiring', () {
    // Demonstrates the BUG the fix closes: a SyncService built exactly the way
    // the OLD `deferredInit` built it (no uploadReplay) burns a queued
    // `file_uploads` op to permanent `failed`. This is the regression that must
    // NEVER reappear.
    test(
        'a SyncService WITHOUT an upload replay burns a file_uploads op to '
        'failed (the pre-fix behaviour)', () async {
      final api = RecordingApiClient();
      // Seed at maxRetries-1 so one failed drain cycle flips it straight to
      // permanent `failed` (deterministic — no F-007 backoff window to wait on).
      final queue = await makeQueue(
        [_uploadOp(retries: SyncQueueManager.maxRetries - 1)],
      );

      // The pre-fix construction: no uploadReplay. The single drain cycle
      // null-crashes on `_uploadReplay!`, is caught generically, and markFailed
      // burns the op to permanent `failed`.
      final service = SyncService(api: api, queue: queue);
      final processed = await service.processQueue();

      expect(
        processed,
        0,
        reason: 'pre-fix: the op crashed, nothing processed',
      );
      expect(
        queue.failedCount,
        1,
        reason: 'pre-fix: the upload op is burned to permanent failed',
      );
      expect(
        queue.pendingCount,
        0,
        reason: 'pre-fix: failed op is excluded from pending — silently lost',
      );
      // It must never have hit the generic sync endpoint either.
      expect(
        api.calls.any((c) => c.contains('file_uploads')),
        isFalse,
        reason: 'file_uploads must never POST to /sync/record',
      );
    });

    // The FIX (R6-02 + R4-44): a SyncService built the way the new
    // `deferredInit` builds the foreground startup service — with
    // `uploadReplay: bootstrapUploadReplay(...)` — hands a queued `file_uploads`
    // op to the real replay instead of null-crashing on `_uploadReplay!`. When
    // the source file is gone, the op is DEAD-LETTERED to `failed` (visible on
    // the failed-sync banner), NOT silently dropped, and NEVER POSTed to the
    // rejected generic endpoint.
    test(
        'bootstrapUploadReplay dead-letters an evicted-source file_uploads op '
        '(visible failure) instead of crashing or silently dropping it',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([_uploadOp()]);

      // Exactly the wiring deferredInit now uses for the 30s foreground flush.
      final service = SyncService(
        api: api,
        queue: queue,
        uploadReplay: bootstrapUploadReplay(api, queue),
      );

      final processed = await service.processQueue();

      expect(
        processed,
        0,
        reason: 'non-retryable upload is not "processed"/completed',
      );
      expect(
        queue.failedCount,
        1,
        reason: 'evicted-source upload must dead-letter, not vanish silently',
      );
      expect(queue.pendingCount, 0);
      expect(
        queue.all,
        hasLength(1),
        reason: 'op survives as a dead-letter for the banner to surface',
      );
      expect(
        api.calls.any((c) => c.contains('file_uploads')),
        isFalse,
        reason: 'file_uploads must never POST to /sync/record',
      );
    });

    test('bootstrapUploadReplay returns a non-null FileUploadReplay', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([]);
      final replay = bootstrapUploadReplay(api, queue);
      expect(replay, isNotNull);
    });

    test('startup replay drains an offline conversation create', () async {
      final api = _ConversationApi();
      final replay = bootstrapMessageReplay(api);

      await replay(
        SyncOperation(
          id: 'conversation-local-1',
          type: SyncOperationType.create,
          table: 'messages',
          entityId: 'direct:recipient-1',
          tenantId: 'tenant-1',
          userId: 'user-1',
          data: const {
            'offlineAction': 'createConversation',
            'participantIds': ['recipient-1'],
            'type': 'direct',
          },
        ),
      );

      expect(api.calls, ['POST /conversations']);
    });

    test('startup replay drains an offline security incident', () async {
      final api = _ConversationApi();
      final replay = bootstrapMessageReplay(api);

      await replay(
        SyncOperation(
          id: 'incident-local-1',
          type: SyncOperationType.create,
          table: 'messages',
          entityId: 'security_incident:incident-1',
          tenantId: 'tenant-1',
          userId: 'guard-1',
          data: const {
            offlineActionKey: createSecurityIncidentOfflineAction,
            'id': '018f7777-7777-4777-8777-777777777777',
            'incident_type': 'Theft',
            'severity': 'high',
            'title': 'Stolen bike',
            'description': 'Bike missing',
            'location': 'Parking Lot',
            'occurred_at': '2026-08-10T09:15:00.000Z',
          },
        ),
      );

      expect(api.calls, ['POST /security-ops/incidents']);
    });
  });
}
