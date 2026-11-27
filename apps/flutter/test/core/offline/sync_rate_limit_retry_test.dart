import 'dart:convert';
import 'dart:io' show HttpDate;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_rate_limit_bucket.dart';
import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/core/offline/sync_retry_policy.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

class _RateLimitedApiClient extends ApiClient {
  _RateLimitedApiClient(this.responseHeaders)
      : super(storage: FakeSecureStorage());

  final Headers responseHeaders;
  int calls = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls++;
    final request = RequestOptions(method: 'POST', path: path);
    throw DioException(
      requestOptions: request,
      response: Response<T>(
        requestOptions: request,
        statusCode: 429,
        headers: responseHeaders,
      ),
      type: DioExceptionType.badResponse,
    );
  }
}

class _AttendancePreflightLimitedApiClient extends RecordingApiClient {
  int preflightCalls = 0;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    preflightCalls++;
    final request = RequestOptions(method: 'GET', path: path);
    throw DioException(
      requestOptions: request,
      response: Response<T>(
        requestOptions: request,
        statusCode: 429,
        headers: Headers.fromMap({
          'retry-after-long': ['60'],
        }),
      ),
      type: DioExceptionType.badResponse,
    );
  }
}

class _OneShotRateLimitedApiClient extends ApiClient {
  _OneShotRateLimitedApiClient(this.responseHeaders)
      : super(storage: FakeSecureStorage());

  final Headers responseHeaders;
  final List<String> calls = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add(path);
    final request = RequestOptions(method: 'POST', path: path);
    if (calls.length == 1) {
      throw DioException(
        requestOptions: request,
        response: Response<T>(
          requestOptions: request,
          statusCode: 429,
          headers: responseHeaders,
        ),
        type: DioExceptionType.badResponse,
      );
    }
    return Response<T>(requestOptions: request, statusCode: 200);
  }
}

void main() {
  group('throttler bucket classification', () {
    DioException failure(String method, String path) => DioException(
          requestOptions: RequestOptions(method: method, path: path),
        );

    test('canonical clinic creates have their own handler bucket', () {
      final grade = makeOp(id: 'grade', table: 'grades');
      final clinic = makeOp(id: 'clinic', table: 'clinic_visits');

      expect(
        SyncRateLimitBuckets.failedFor(
          failure('POST', '/api/v1/sync/record/grades'),
          grade,
        ),
        SyncRateLimitBuckets.syncCreate,
      );
      expect(
        SyncRateLimitBuckets.failedFor(
          failure('POST', '/clinic-visits'),
          clinic,
        ),
        SyncRateLimitBuckets.clinicCreate,
      );
      expect(
        SyncRateLimitBuckets.failedFor(
          failure('PATCH', '/sync/record/grades/grade-1'),
          grade,
        ),
        SyncRateLimitBuckets.syncUpdate,
      );
    });

    test('external storage failures are operation-local', () {
      final first = makeOp(id: 'upload-1', table: 'file_uploads');
      final second = makeOp(id: 'upload-2', table: 'file_uploads');
      final external = failure(
        'PUT',
        'https://storage.example.test/object/presigned',
      );

      expect(
        SyncRateLimitBuckets.failedFor(external, first),
        isNot(SyncRateLimitBuckets.failedFor(external, second)),
      );
    });

    test('an uploaded checkpoint no longer uses the upload-url handler', () {
      final checkpointed = makeOp(
        id: 'upload-checkpointed',
        table: 'file_uploads',
      ).copyWith(
        data: {
          'uploadedPath': 'tenant/file.jpg',
          'uploadCategory': 'document',
          'uploadFileName': 'file.jpg',
          'uploadMimeType': 'image/jpeg',
          'uploadSizeBytes': 42,
          'uploadPutAcknowledged': true,
        },
      );

      expect(
        SyncRateLimitBuckets.possibleFor(checkpointed),
        isNot(contains(SyncRateLimitBuckets.fileReserve)),
      );
      expect(
        SyncRateLimitBuckets.possibleFor(checkpointed),
        contains(SyncRateLimitBuckets.fileConfirm),
      );

      final reservedBeforePut = checkpointed.copyWith(
        id: 'upload-reserved',
        data: {
          ...checkpointed.data,
          'uploadUrl': 'https://storage.example.test/presigned',
          'uploadPutAcknowledged': false,
        },
      );
      expect(
        SyncRateLimitBuckets.possibleFor(reservedBeforePut),
        contains(SyncRateLimitBuckets.fileReserve),
      );
    });

    test('custom message-channel actions use their actual endpoint buckets',
        () {
      final incident = makeOp(id: 'incident', table: 'messages').copyWith(
        data: const {
          offlineActionKey: createSecurityIncidentOfflineAction,
        },
      );
      final conversation =
          makeOp(id: 'conversation', table: 'messages').copyWith(
        data: const {
          offlineActionKey: createConversationOfflineAction,
        },
      );

      expect(
        SyncRateLimitBuckets.possibleFor(incident),
        contains(SyncRateLimitBuckets.securityIncidentCreate),
      );
      expect(
        SyncRateLimitBuckets.possibleFor(incident),
        isNot(contains(SyncRateLimitBuckets.messageSend)),
      );
      expect(
        SyncRateLimitBuckets.possibleFor(conversation),
        contains(SyncRateLimitBuckets.conversationCreate),
      );
      expect(
        SyncRateLimitBuckets.failedFor(
          failure('POST', '/api/v1/security-ops/incidents'),
          incident,
        ),
        SyncRateLimitBuckets.securityIncidentCreate,
      );
      expect(
        SyncRateLimitBuckets.failedFor(
          failure('POST', '/conversations'),
          conversation,
        ),
        SyncRateLimitBuckets.conversationCreate,
      );
    });
  });

  group('Retry-After parsing', () {
    final now = DateTime.utc(2026, 7, 31, 12);

    test('uses the latest active named or standard delta-seconds tier', () {
      final headers = Headers.fromMap({
        'retry-after': ['15'],
        'retry-after-short': ['1'],
        'retry-after-long': ['60'],
      });

      expect(
        SyncRetryPolicy.retryAfterAt(headers, now: now),
        now.add(const Duration(seconds: 60)).millisecondsSinceEpoch,
      );
    });

    test('accepts a standard HTTP-date', () {
      final retryAt = now.add(const Duration(minutes: 2));
      final headers = Headers.fromMap({
        'retry-after': [HttpDate.format(retryAt)],
      });

      expect(
        SyncRetryPolicy.retryAfterAt(headers, now: now),
        retryAt.millisecondsSinceEpoch,
      );
    });

    test('rejects invalid, negative, and overflowing values', () {
      final headers = Headers.fromMap({
        'retry-after': [
          '-1',
          'not-a-date',
          '999999999999999999999999999999999999',
        ],
      });

      expect(SyncRetryPolicy.retryAfterAt(headers, now: now), isNull);
    });
  });

  group('HTTP 429 offline replay handling', () {
    for (final missingDeadline in <({String label, Headers headers})>[
      (label: 'headerless', headers: Headers()),
      (
        label: 'nonfuture',
        headers: Headers.fromMap({
          'retry-after': ['Wed, 21 Oct 2015 07:28:00 GMT'],
        }),
      ),
    ]) {
      test('${missingDeadline.label} 429 does not starve a later mutation',
          () async {
        final api = _OneShotRateLimitedApiClient(missingDeadline.headers);
        final queue = await makeQueue([
          makeOp(id: 'rate-limited'),
          makeOp(id: 'later', table: 'clinic_visits'),
        ]);

        final processed = await SyncService(
                enabledLegacyOperations: kTestEnabledLegacyReplays,
                api: api,
                queue: queue,)
            .processQueue();

        expect(api.calls, hasLength(2));
        expect(processed, 1);
        expect(queue.all, hasLength(2));
        final retained = queue.all
            .singleWhere((operation) => operation.id == 'rate-limited');
        expect(retained.id, 'rate-limited');
        expect(retained.retries, 1);
        expect(retained.status, SyncStatus.pending);
        expect(
          queue.all.singleWhere((operation) => operation.id == 'later').status,
          SyncStatus.committed,
        );
      });
    }

    test('preserves the operation retry budget', () async {
      final api = _RateLimitedApiClient(
        Headers.fromMap({
          'retry-after-long': ['60'],
        }),
      );
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      expect(queue.pendingCount, 1);
      expect(queue.failedCount, 0);
      expect(queue.all.single.retries, 0);
    });

    test('stops the owner drain after the first rate-limit response', () async {
      final api = _RateLimitedApiClient(
        Headers.fromMap({
          'retry-after-long': ['60'],
        }),
      );
      final queue = await makeQueue([
        makeOp(id: 'op-1'),
        makeOp(id: 'op-2'),
      ]);
      final service = SyncService(
          enabledLegacyOperations: kTestEnabledLegacyReplays,
          api: api,
          queue: queue,);

      await service.processQueue();

      expect(api.calls, 1, reason: 'siblings share the same server quota');
      expect(queue.all.every((op) => op.retries == 0), isTrue);
      expect(queue.all.every((op) => op.retryNotBeforeAt != null), isTrue);
      expect(
        queue.all.map((op) => op.retryNotBeforeAt).toSet(),
        hasLength(1),
        reason: 'generic creates share one backend controller handler',
      );
    });

    test('a message quota does not defer unrelated generic writes', () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        makeOp(id: 'message-1', table: 'messages').copyWith(userId: 'user-a'),
        makeOp(id: 'grade-1', table: 'grades').copyWith(userId: 'user-a'),
      ]);
      var messageCalls = 0;
      Future<void> replayMessage(SyncOperation operation) async {
        messageCalls++;
        final request = RequestOptions(method: 'POST', path: '/messages');
        throw DioException(
          requestOptions: request,
          response: Response<void>(
            requestOptions: request,
            statusCode: 429,
            headers: Headers.fromMap({
              'retry-after-long': ['86400'],
            }),
          ),
          type: DioExceptionType.badResponse,
        );
      }

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => 'user-a',
        currentTenantId: () => 'tenant-1',
        messageReplay: replayMessage,
      );
      await service.processQueue();

      final messageDeadline =
          queue.all.singleWhere((op) => op.id == 'message-1').retryNotBeforeAt;
      expect(messageDeadline, isNotNull);
      expect(
        queue.all.singleWhere((op) => op.id == 'message-1').rateLimitBucket,
        SyncRateLimitBuckets.messageSend,
      );
      expect(
        queue.all.singleWhere((op) => op.id == 'grade-1').retryNotBeforeAt,
        isNull,
      );

      await queue.enqueue(
        makeOp(id: 'clinic-1', table: 'clinic_visits')
            .copyWith(userId: 'user-a'),
      );
      await queue.enqueue(
        makeOp(id: 'message-2', table: 'messages').copyWith(userId: 'user-a'),
      );
      expect(
        queue.all.singleWhere((op) => op.id == 'clinic-1').retryNotBeforeAt,
        isNull,
      );
      expect(
        queue.all.singleWhere((op) => op.id == 'message-2').retryNotBeforeAt,
        messageDeadline,
      );
      expect(
        queue.all.singleWhere((op) => op.id == 'message-2').rateLimitBucket,
        SyncRateLimitBuckets.messageSend,
      );

      await service.processQueue();

      expect(messageCalls, 1);
      expect(
        api.calls,
        ['POST /sync/record/grades', 'POST /clinic-visits'],
      );
      expect(
        queue.all.map((op) => op.id).toSet(),
        {'message-1', 'clinic-1', 'message-2'},
      );
      expect(
        queue.all.singleWhere((op) => op.id == 'clinic-1').status,
        SyncStatus.committed,
      );
    });

    test('a chat quota does not delay a queued security incident', () async {
      final api = RecordingApiClient();
      final chat = makeOp(id: 'chat', table: 'messages').copyWith(
        userId: 'user-a',
        data: const {
          'conversationId': 'conversation-1',
          'content': 'Hello',
          'clientMessageId': 'chat',
        },
      );
      final incident = makeOp(id: 'incident', table: 'messages').copyWith(
        userId: 'user-a',
        data: const {
          offlineActionKey: createSecurityIncidentOfflineAction,
          'id': 'incident-1',
          'description': 'Gate breach',
        },
      );
      final queue = await makeQueue([chat, incident]);
      var chatRequests = 0;
      var incidentRequests = 0;
      Future<void> replay(SyncOperation operation) async {
        if (operation.data[offlineActionKey] ==
            createSecurityIncidentOfflineAction) {
          incidentRequests++;
          return;
        }
        chatRequests++;
        final request = RequestOptions(method: 'POST', path: '/messages');
        throw DioException(
          requestOptions: request,
          response: Response<void>(
            requestOptions: request,
            statusCode: 429,
            headers: Headers.fromMap({
              'retry-after-long': ['86400'],
            }),
          ),
          type: DioExceptionType.badResponse,
        );
      }

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => 'user-a',
        currentTenantId: () => 'tenant-1',
        messageReplay: replay,
      );
      await service.processQueue();
      await queue.enqueue(
        incident.copyWith(
          id: 'incident-after',
          entityId: 'entity-incident-after',
          data: const {
            offlineActionKey: createSecurityIncidentOfflineAction,
            'id': 'incident-2',
            'description': 'Fence cut',
          },
        ),
      );
      expect(
        queue.all
            .singleWhere((operation) => operation.id == 'incident-after')
            .retryNotBeforeAt,
        isNull,
      );
      await service.processQueue();

      expect(chatRequests, 1, reason: 'the chat must honor Retry-After');
      expect(
        incidentRequests,
        2,
        reason: 'both safety reports are independent',
      );
      expect(
        queue.all.map((operation) => operation.id),
        ['chat', 'incident', 'incident-after'],
      );
      expect(
        queue.all
            .where((operation) => operation.id.startsWith('incident'))
            .every((operation) => operation.status == SyncStatus.committed),
        isTrue,
      );
    });

    test('a security quota still backs off the same incident handler',
        () async {
      final api = RecordingApiClient();
      SyncOperation incident(String id) =>
          makeOp(id: id, table: 'messages').copyWith(
            userId: 'user-a',
            data: {
              offlineActionKey: createSecurityIncidentOfflineAction,
              'id': id,
            },
          );
      final chat = makeOp(id: 'chat', table: 'messages').copyWith(
        userId: 'user-a',
        data: const {
          'conversationId': 'conversation-1',
          'content': 'Hello',
          'clientMessageId': 'chat',
        },
      );
      final queue = await makeQueue([
        incident('incident-1'),
        incident('incident-2'),
        chat,
      ]);
      var incidentRequests = 0;
      var chatRequests = 0;
      Future<void> replay(SyncOperation operation) async {
        if (operation.data[offlineActionKey] !=
            createSecurityIncidentOfflineAction) {
          chatRequests++;
          return;
        }
        incidentRequests++;
        final request = RequestOptions(
          method: 'POST',
          path: '/security-ops/incidents',
        );
        throw DioException(
          requestOptions: request,
          response: Response<void>(
            requestOptions: request,
            statusCode: 429,
            headers: Headers.fromMap({
              'retry-after': ['60'],
            }),
          ),
          type: DioExceptionType.badResponse,
        );
      }

      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => 'user-a',
        currentTenantId: () => 'tenant-1',
        messageReplay: replay,
      );
      await service.processQueue();
      await service.processQueue();

      final incidents = queue.all.where(
        (operation) =>
            operation.data[offlineActionKey] ==
            createSecurityIncidentOfflineAction,
      );
      expect(incidentRequests, 1);
      expect(chatRequests, 1, reason: 'chat uses a different handler');
      expect(
        incidents.map((operation) => operation.retryNotBeforeAt).toSet(),
        hasLength(1),
      );
      expect(
        incidents.every(
          (operation) =>
              operation.rateLimitBucket ==
              SyncRateLimitBuckets.securityIncidentCreate,
        ),
        isTrue,
      );
    });

    test('attendance preflight quota defers only attendance creates', () async {
      final api = _AttendancePreflightLimitedApiClient();
      final queue = await makeQueue([
        makeOp(id: 'attendance-1', table: 'attendance_records')
            .copyWith(userId: 'user-a'),
        makeOp(id: 'attendance-2', table: 'attendance_records')
            .copyWith(userId: 'user-a'),
        makeOp(id: 'grade-1', table: 'grades').copyWith(userId: 'user-a'),
      ]);
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => 'user-a',
        currentTenantId: () => 'tenant-1',
      );

      await service.processQueue();

      final attendance = queue.all.where(
        (operation) => operation.table == 'attendance_records',
      );
      expect(api.preflightCalls, 1);
      expect(
        attendance.every((operation) => operation.retryNotBeforeAt != null),
        isTrue,
      );
      expect(
        attendance.map((operation) => operation.retryNotBeforeAt).toSet(),
        hasLength(1),
      );
      expect(
        queue.all
            .singleWhere((operation) => operation.id == 'grade-1')
            .retryNotBeforeAt,
        isNull,
      );
    });

    test('persists the server deadline across queue manager restarts',
        () async {
      final storage = FakeSecureStorage();
      final lock = InMemorySyncQueueLock();
      final queue = SyncQueueManager(storage: storage, lock: lock);
      await queue.init();
      await queue.enqueue(makeOp(id: 'op-1').copyWith(userId: 'user-a'));
      await queue.enqueue(makeOp(id: 'op-2').copyWith(userId: 'user-a'));
      await queue.enqueue(makeOp(id: 'op-b').copyWith(userId: 'user-b'));
      final api = _RateLimitedApiClient(
        Headers.fromMap({
          'retry-after-long': ['60'],
        }),
      );
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        currentUserId: () => 'user-a',
        currentTenantId: () => 'tenant-1',
      );
      final before = DateTime.now().millisecondsSinceEpoch;

      await service.processQueue();
      await queue.enqueue(makeOp(id: 'op-3').copyWith(userId: 'user-a'));

      final after = DateTime.now().millisecondsSinceEpoch;
      final ownerOps = queue.all.where((op) => op.userId == 'user-a');
      expect(ownerOps.every((op) => op.retries == 0), isTrue);
      expect(ownerOps.every((op) => op.rateLimitObservedAt != null), isTrue);
      expect(
        ownerOps.every(
          (op) =>
              op.retryNotBeforeAt! >= before + 60000 &&
              op.retryNotBeforeAt! <= after + 60000,
        ),
        isTrue,
      );
      expect(
        queue.all.singleWhere((op) => op.userId == 'user-b').retryNotBeforeAt,
        isNull,
      );

      final reloaded = SyncQueueManager(storage: storage, lock: lock);
      await reloaded.init();
      expect(
        reloaded.all.where((op) => op.userId == 'user-a').every(
              (op) => op.rateLimitBucket == SyncRateLimitBuckets.syncCreate,
            ),
        isTrue,
      );
      expect(
        reloaded.all.where((op) => op.userId == 'user-a').every(
              (op) => op.rateLimitObservedAt != null,
            ),
        isTrue,
      );
      await SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: reloaded,
        currentUserId: () => 'user-a',
        currentTenantId: () => 'tenant-1',
      ).processQueue();

      expect(api.calls, 1, reason: 'restart must honor the durable deadline');
    });

    test('missing deadlines consume bounded retries without inventing a date',
        () async {
      final api = _RateLimitedApiClient(Headers());
      final queue = await makeQueue([
        makeOp(id: 'op-1'),
        makeOp(id: 'op-2'),
      ]);

      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue();

      expect(api.calls, 2);
      expect(queue.all.every((op) => op.status == SyncStatus.pending), isTrue);
      expect(queue.all.every((op) => op.retries == 1), isTrue);
      expect(queue.all.every((op) => op.retryNotBeforeAt == null), isTrue);
    });
  });

  group('rate-limit claim fencing', () {
    test('rebases a persisted deadline after wall-clock rollback', () async {
      final storage = FakeSecureStorage();
      final correctedClock = DateTime.now().millisecondsSinceEpoch;
      final wrongFutureClock =
          correctedClock + const Duration(days: 365).inMilliseconds;
      final persisted = makeOp(id: 'clock-rollback').toJson()
        ..['retryNotBeforeAt'] = wrongFutureClock + 60000
        ..['rateLimitBucket'] = SyncRateLimitBuckets.syncCreate
        ..['rateLimitObservedAt'] = wrongFutureClock;
      await storage.write(
        key: SyncQueuePersistence.storageKey,
        value: jsonEncode([persisted]),
      );
      final queue = SyncQueueManager(
        storage: storage,
        lock: InMemorySyncQueueLock(),
      );
      final before = DateTime.now().millisecondsSinceEpoch;
      await queue.init();
      final api = RecordingApiClient();

      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue(force: true);

      final after = DateTime.now().millisecondsSinceEpoch;
      final rebased = queue.all.single.retryNotBeforeAt!;
      expect(api.calls, isEmpty, reason: 'force must still honor Retry-After');
      expect(rebased, greaterThanOrEqualTo(before + 60000));
      expect(rebased, lessThanOrEqualTo(after + 60000));
    });

    test('preserves a future HTTP-date when the observed clock was ahead',
        () async {
      final correctedClock = DateTime.now().millisecondsSinceEpoch;
      final absoluteDeadline = correctedClock + 60000;
      final wrongFutureClock =
          correctedClock + const Duration(days: 365).inMilliseconds;
      final queue = await makeQueue([
        makeOp(id: 'http-date-rollback').copyWith(
          retryNotBeforeAt: absoluteDeadline,
          rateLimitBucket: SyncRateLimitBuckets.syncCreate,
          rateLimitObservedAt: wrongFutureClock,
        ),
      ]);
      final api = RecordingApiClient();

      await SyncService(
              enabledLegacyOperations: kTestEnabledLegacyReplays,
              api: api,
              queue: queue,)
          .processQueue(force: true);

      expect(api.calls, isEmpty);
      expect(queue.all.single.retryNotBeforeAt, absoluteDeadline);
    });

    test('releases a legacy owner-wide deadline with no handler bucket', () {
      final json = makeOp(id: 'legacy').toJson()
        ..['retryNotBeforeAt'] =
            DateTime.now().add(const Duration(days: 1)).millisecondsSinceEpoch
        ..remove('rateLimitBucket');

      final restored = SyncOperation.fromJson(json);

      expect(restored.retryNotBeforeAt, isNull);
      expect(restored.rateLimitBucket, isNull);
    });

    test('releases a scoped legacy deadline with no clock anchor', () {
      final json = makeOp(id: 'legacy-anchorless').toJson()
        ..['retryNotBeforeAt'] =
            DateTime.now().add(const Duration(days: 1)).millisecondsSinceEpoch
        ..['rateLimitBucket'] = SyncRateLimitBuckets.syncCreate
        ..remove('rateLimitObservedAt');

      final restored = SyncOperation.fromJson(json);

      expect(restored.retryNotBeforeAt, isNull);
      expect(restored.rateLimitBucket, isNull);
      expect(restored.rateLimitObservedAt, isNull);
    });

    test('direct claim persists a corrected clock anchor', () async {
      final now = DateTime.now().millisecondsSinceEpoch;
      final wrongFutureClock = now + const Duration(days: 365).inMilliseconds;
      final queue = await makeQueue([
        makeOp(id: 'direct-claim').copyWith(
          retryNotBeforeAt: wrongFutureClock + 60000,
          rateLimitBucket: SyncRateLimitBuckets.syncCreate,
          rateLimitObservedAt: wrongFutureClock,
        ),
      ]);
      final before = DateTime.now().millisecondsSinceEpoch;

      expect(await queue.claim('direct-claim'), isFalse);

      final after = DateTime.now().millisecondsSinceEpoch;
      final operation = queue.all.single;
      expect(operation.retryNotBeforeAt, greaterThanOrEqualTo(before + 60000));
      expect(operation.retryNotBeforeAt, lessThanOrEqualTo(after + 60000));
      expect(operation.rateLimitObservedAt, inInclusiveRange(before, after));
    });

    test('clock recovery caps a persisted untrusted delay', () async {
      final now = DateTime.now().millisecondsSinceEpoch;
      final wrongFutureClock = now + const Duration(days: 365).inMilliseconds;
      final queue = await makeQueue([
        makeOp(id: 'oversized-delay').copyWith(
          retryNotBeforeAt:
              wrongFutureClock + const Duration(days: 30).inMilliseconds,
          rateLimitBucket: SyncRateLimitBuckets.syncCreate,
          rateLimitObservedAt: wrongFutureClock,
        ),
      ]);
      final before = DateTime.now().millisecondsSinceEpoch;

      expect(await queue.claim('oversized-delay'), isFalse);

      final after = DateTime.now().millisecondsSinceEpoch;
      final deadline = queue.all.single.retryNotBeforeAt!;
      expect(
        deadline,
        greaterThanOrEqualTo(before + const Duration(days: 1).inMilliseconds),
      );
      expect(
        deadline,
        lessThanOrEqualTo(after + const Duration(days: 1).inMilliseconds),
      );
    });

    test('blocks future deadlines and clears an expired one when claimed',
        () async {
      final now = DateTime.now().millisecondsSinceEpoch;
      final queue = await makeQueue([
        makeOp(id: 'future').copyWith(
          userId: 'user-a',
          retryNotBeforeAt: now + 60000,
          rateLimitBucket: SyncRateLimitBuckets.syncCreate,
          rateLimitObservedAt: now,
        ),
        makeOp(id: 'expired').copyWith(
          userId: 'user-b',
          retryNotBeforeAt: now - 1,
          rateLimitBucket: SyncRateLimitBuckets.syncCreate,
          rateLimitObservedAt: now - 60001,
        ),
      ]);

      expect(await queue.claim('future'), isFalse);
      expect(await queue.claim('expired'), isTrue);
      expect(
        queue.all.singleWhere((op) => op.id == 'expired').retryNotBeforeAt,
        isNull,
      );
      expect(
        queue.all.singleWhere((op) => op.id == 'expired').rateLimitBucket,
        isNull,
      );
      expect(
        queue.all.singleWhere((op) => op.id == 'expired').rateLimitObservedAt,
        isNull,
      );
    });
  });
}
