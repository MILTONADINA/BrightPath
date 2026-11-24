// ADR-012 F7 — stale generation authorizes nothing (NATIVE-SESSION-AC-003):
// the WorkManager dispatch path.
//
// f7_stale_generation_test.dart covers the foreground typed-intent dispatcher.
// The CI-tier row also names "a WorkManager job ... from the old generation".
// The WorkManager drain fences on sync_user_id/sync_tenant_id only
// (core/offline/background_sync.dart:117-125) and never reads the session
// entry's bp_generation, so after a same-principal re-login it still
// dispatches work captured under the earlier session. The control case shows
// the principal/tenant fence itself does work; what is missing is the
// generation dimension, not the fence.

import 'dart:convert';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';

/// Records the endpoints the background flush posts to; no network is used.
class _RecordingApi extends ApiClient {
  _RecordingApi() : super(storage: FakeSecureStorage());

  final posts = <String>[];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: null,
    );
  }
}

String _sessionEntry(String refresh, String generation) => jsonEncode({
      'access_token': refreshOnlyAccessPlaceholder,
      'refresh_token': refresh,
      'expires_at': 0,
      'bp_generation': generation,
    });

SyncOperation _visitOp() => SyncFieldPayloads.clinicVisitOp(
      visitId: 'v1',
      studentId: 's1',
      complaint: 'fever',
      tenantId: 'tenant-1',
      userId: 'teacher-a',
    );

Future<SyncQueueManager> _seededQueue(FakeSecureStorage storage) async {
  final queue = SyncQueueManager(storage: storage);
  await queue.init();
  await queue.enqueue(_visitOp());
  return queue;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F7 NOT_PROVEN (the WorkManager drain fences on '
      'sync_user_id/sync_tenant_id only — background_sync.dart:117-125 reads '
      'no session generation — so a job firing after a same-principal '
      're-login dispatches intents captured under the earlier generation)',
      () async {
    final storage = FakeSecureStorage()
      ..seed(syncUserIdKey, 'teacher-a')
      ..seed(syncTenantIdKey, 'tenant-1')
      ..seed(nativeSessionPersistKey(), _sessionEntry('refresh-A', 'gen-A'));
    final queue = await _seededQueue(storage);

    // The same principal signs in again: new provider session, new generation,
    // identical fence keys.
    storage.seed(nativeSessionPersistKey(), _sessionEntry('refresh-B', 'gen-B'));

    final api = _RecordingApi();
    final processed = await runQueueFlush(
      api: api,
      queue: queue,
      currentUserId: () => storage.rawRead(syncUserIdKey),
      currentTenantId: () => storage.rawRead(syncTenantIdKey),
    );

    expect(processed, 1);
    expect(api.posts, ['/clinic-visits']);
    expect(queue.pendingCount, 0);
  });

  test(
      'ADR-012 F7 NATIVE-SESSION-AC-003 control: the same WorkManager drain '
      'suppresses the row once the principal fence changes', () async {
    final storage = FakeSecureStorage()
      ..seed(syncUserIdKey, 'teacher-b')
      ..seed(syncTenantIdKey, 'tenant-1')
      ..seed(nativeSessionPersistKey(), _sessionEntry('refresh-B', 'gen-B'));
    final queue = await _seededQueue(storage);

    final api = _RecordingApi();
    final processed = await runQueueFlush(
      api: api,
      queue: queue,
      currentUserId: () => storage.rawRead(syncUserIdKey),
      currentTenantId: () => storage.rawRead(syncTenantIdKey),
    );

    expect(processed, 0);
    expect(api.posts, isEmpty);
    expect(queue.pendingCount, 1);
  });
}
