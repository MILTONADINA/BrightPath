import 'dart:io' show HttpDate;

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_retry_policy.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

class _RateLimitedApiClient extends ApiClient {
  _RateLimitedApiClient(this.headers) : super(storage: FakeSecureStorage());

  final Headers headers;
  int calls = 0;

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    calls++;
    final request = RequestOptions(path: path);
    throw DioException(
      requestOptions: request,
      response: Response<T>(
        requestOptions: request,
        statusCode: 429,
        headers: headers,
      ),
      type: DioExceptionType.badResponse,
    );
  }
}

void main() {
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
    test('preserves the operation retry budget', () async {
      final api = _RateLimitedApiClient(
        Headers.fromMap({
          'retry-after-long': ['60'],
        }),
      );
      final queue = await makeQueue([makeOp(id: 'op-1')]);
      final service = SyncService(api: api, queue: queue);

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
      final service = SyncService(api: api, queue: queue);

      await service.processQueue();

      expect(api.calls, 1, reason: 'siblings share the same server quota');
      expect(queue.all.every((op) => op.retries == 0), isTrue);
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
      await SyncService(
        api: api,
        queue: reloaded,
        currentUserId: () => 'user-a',
        currentTenantId: () => 'tenant-1',
      ).processQueue();

      expect(api.calls, 1, reason: 'restart must honor the durable deadline');
    });

    test('preserves budget without inventing a missing deadline', () async {
      final api = _RateLimitedApiClient(Headers());
      final queue = await makeQueue([
        makeOp(id: 'op-1'),
        makeOp(id: 'op-2'),
      ]);

      await SyncService(api: api, queue: queue).processQueue();

      expect(api.calls, 1);
      expect(queue.all.every((op) => op.status == SyncStatus.pending), isTrue);
      expect(queue.all.every((op) => op.retries == 0), isTrue);
      expect(queue.all.every((op) => op.retryNotBeforeAt == null), isTrue);
    });
  });

  group('rate-limit claim fencing', () {
    test('blocks future deadlines and clears an expired one when claimed',
        () async {
      final now = DateTime.now().millisecondsSinceEpoch;
      final queue = await makeQueue([
        makeOp(id: 'future').copyWith(
          userId: 'user-a',
          retryNotBeforeAt: now + 60000,
        ),
        makeOp(id: 'expired').copyWith(
          userId: 'user-b',
          retryNotBeforeAt: now - 1,
        ),
      ]);

      expect(await queue.claim('future'), isFalse);
      expect(await queue.claim('expired'), isTrue);
      expect(
        queue.all.singleWhere((op) => op.id == 'expired').retryNotBeforeAt,
        isNull,
      );
    });
  });
}
