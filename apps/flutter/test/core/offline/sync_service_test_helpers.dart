// test/core/offline/sync_service_test_helpers.dart
//
// Shared fakes and helpers for SyncService split tests.

import 'dart:async';
import 'dart:collection';

import 'package:dio/dio.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

/// Test-only stand-in for a release profile that enables every legacy generic
/// table replay (`legacy.sync.record.*`). Replay-mechanics tests (retry budget,
/// backoff, conflicts) need a sendable generic op; the default (empty) set
/// keeps the Feature 39 FR-003 / FR-010 lock, proven in
/// test/offline/fr_003_legacy_generic_replay_lock_test.dart.
class _AllLegacyReplaysEnabled extends SetBase<String> {
  @override
  bool contains(Object? element) =>
      element is String && element.startsWith('legacy.sync.record.');
  @override
  Iterator<String> get iterator => const <String>[].iterator;
  @override
  int get length => 0;
  @override
  String? lookup(Object? element) =>
      contains(element) ? element as String : null;
  @override
  bool add(String value) => throw UnsupportedError('read-only');
  @override
  bool remove(Object? value) => throw UnsupportedError('read-only');
  @override
  Set<String> toSet() => this;
}

final Set<String> kTestEnabledLegacyReplays = _AllLegacyReplaysEnabled();

/// File-free queue lock for widget tests running in Flutter's FakeAsync zone.
///
/// Callers still enter one at a time, so concurrent queue mutations exercise
/// the same serialization contract as the production cross-process lock.
class InMemorySyncQueueLock extends SyncQueueLock {
  InMemorySyncQueueLock() : super(lockPath: 'unused-in-memory-lock');

  Future<void> _tail = Future<void>.value();

  @override
  Future<T> synchronized<T>(Future<T> Function() action) {
    final predecessor = _tail;
    final release = Completer<void>();
    _tail = release.future;
    return _runAfter(predecessor, release, action);
  }

  Future<T> _runAfter<T>(
    Future<void> predecessor,
    Completer<void> release,
    Future<T> Function() action,
  ) async {
    await predecessor;
    try {
      return await action();
    } finally {
      release.complete();
    }
  }
}

class RecordingApiClient extends ApiClient {
  final List<String> calls = [];
  bool shouldThrow = false;
  int? conflictStatusCode;
  Object? conflictResponseData;

  RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    if (shouldThrow) {
      final statusCode = conflictStatusCode;
      throw DioException(
        requestOptions: RequestOptions(path: path),
        response: statusCode != null
            ? Response<T>(
                statusCode: statusCode,
                data: conflictResponseData as T?,
                requestOptions: RequestOptions(path: path),
              )
            : null,
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    calls.add('PATCH $path');
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> delete<T>(String path, {Object? data}) async {
    calls.add('DELETE $path');
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

SyncOperation makeOp({
  String id = 'op-1',
  SyncOperationType type = SyncOperationType.create,
  String table = 'grades',
  String tenantId = 'tenant-1',
  int retries = 0,
  int? timestamp,
}) =>
    SyncOperation(
      id: id,
      type: type,
      table: table,
      entityId: 'entity-$id',
      data: {'id': 'entity-$id', 'key': 'value'},
      tenantId: tenantId,
      retries: retries,
      timestamp: timestamp,
    );

Future<SyncQueueManager> makeQueue(List<SyncOperation> ops) async {
  final mgr = isolatedSyncQueue(storage: FakeSecureStorage());
  await mgr.init();
  for (final op in ops) {
    await mgr.enqueue(op);
  }
  return mgr;
}
