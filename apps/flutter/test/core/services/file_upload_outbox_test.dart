import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_rate_limit_bucket.dart';
import 'package:brightpath/core/services/file_upload_service.dart';

import '../../helpers/fake_secure_storage.dart';
import '../offline/sync_service_test_helpers.dart' show InMemorySyncQueueLock;

class _NoNetworkApiClient extends ApiClient {
  _NoNetworkApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) {
    throw StateError('replay reached the upload protocol');
  }
}

class _SignedUrlApiClient extends _NoNetworkApiClient {
  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    return Response<T>(
      data: {'signedUrl': 'https://files.example.test/signed'} as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

class _SupportPathProvider extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _SupportPathProvider(this.path);

  final String path;

  @override
  Future<String?> getApplicationSupportPath() async => path;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late PathProviderPlatform originalPathProvider;
  late Directory sandbox;

  setUp(() async {
    originalPathProvider = PathProviderPlatform.instance;
    sandbox =
        await Directory.systemTemp.createTemp('brightpath_upload_outbox_');
    PathProviderPlatform.instance = _SupportPathProvider(sandbox.path);
  });

  tearDown(() async {
    PathProviderPlatform.instance = originalPathProvider;
    if (sandbox.existsSync()) await sandbox.delete(recursive: true);
  });

  test('offline enqueue survives picker-cache eviction before replay',
      () async {
    final pickerCache = Directory('${sandbox.path}/picker-cache')
      ..createSync(recursive: true);
    final source = File('${pickerCache.path}/captured.jpg')
      ..writeAsBytesSync(const [1, 2, 3, 4, 5]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final service = FileUploadService(
      // Feature 27 FR-003: test admits the offline upload (V1 admits none).
      requireOfflineAdmission: (_) {},
      apiClient: _NoNetworkApiClient(),
      isOnline: () => false,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    final operation = queue.pending.single;
    final queuedPath = operation.data['filePath'] as String;

    await source.delete(); // Android may reclaim image_picker's cache here.

    // A durable copy lets replay reach the protocol after the picker file is
    // gone. The fake API deliberately stops it at that boundary.
    await expectLater(
      service.replayQueued(operation),
      throwsA(isA<StateError>()),
    );
    expect(queuedPath, isNot(source.path));
    expect(File(queuedPath).readAsBytesSync(), const [1, 2, 3, 4, 5]);
  });

  test('staged bytes are removed only after reconciliation succeeds', () async {
    final source = File('${sandbox.path}/captured.png')
      ..writeAsBytesSync(const [7, 8, 9]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    late File staged;
    var reconciled = false;
    final service = FileUploadService(
      // Feature 27 FR-003: test admits the offline upload (V1 admits none).
      requireOfflineAdmission: (_) {},
      apiClient: _SignedUrlApiClient(),
      isOnline: () => false,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      reconcile: (_, __) async {
        expect(staged.existsSync(), isTrue);
        reconciled = true;
      },
    );

    await expectLater(
      service.upload(source),
      throwsA(isA<FileUploadOfflineException>()),
    );
    await queue.patchData(
      queue.pending.single.id,
      {'confirmedFileId': 'file-confirmed'},
    );
    final operation = queue.pending.single;
    staged = File(operation.data['filePath'] as String);

    await service.replayQueued(operation);

    expect(reconciled, isTrue);
    expect(staged.existsSync(), isFalse);
  });

  test('an online upload stays queued while its server bucket is deferred',
      () async {
    final source = File('${sandbox.path}/deferred.jpg')
      ..writeAsBytesSync(const [7, 4, 7]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final now = DateTime.now().millisecondsSinceEpoch;
    final wrongFutureClock = now + const Duration(days: 365).inMilliseconds;
    await queue.enqueue(
      SyncOperation(
        id: 'existing-upload',
        type: SyncOperationType.create,
        table: 'file_uploads',
        entityId: 'existing-upload',
        data: const {},
        tenantId: 'tenant-1',
        userId: 'user-1',
        retryNotBeforeAt: wrongFutureClock + 60000,
        rateLimitBucket: SyncRateLimitBuckets.fileReserve,
        rateLimitObservedAt: wrongFutureClock,
      ),
    );
    final service = FileUploadService(
      // Feature 27 FR-003: test admits the offline upload (V1 admits none).
      requireOfflineAdmission: (_) {},
      apiClient: _NoNetworkApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
    );
    final before = DateTime.now().millisecondsSinceEpoch;

    await expectLater(
      service.upload(source),
      throwsA(
        isA<FileUploadOfflineException>().having(
          (error) => error.message,
          'message',
          contains('rate limit'),
        ),
      ),
    );

    expect(queue.pending, hasLength(2));
    final deferred = queue.pending.singleWhere(
      (operation) => operation.id != 'existing-upload',
    );
    expect(File(deferred.data['filePath'] as String).existsSync(), isTrue);
    final after = DateTime.now().millisecondsSinceEpoch;
    expect(
      queue.pending.every(
        (operation) =>
            operation.retryNotBeforeAt! >= before + 60000 &&
            operation.retryNotBeforeAt! <= after + 60000,
      ),
      isTrue,
    );
  });

  test('explicit discard removes both the operation and its staged bytes',
      () async {
    final source = File('${sandbox.path}/discard.jpg')
      ..writeAsBytesSync(const [4, 2]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final service = FileUploadService(
      // Feature 27 FR-003: test admits the offline upload (V1 admits none).
      requireOfflineAdmission: (_) {},
      apiClient: _NoNetworkApiClient(),
      isOnline: () => false,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
    );

    await expectLater(
      service.upload(source),
      throwsA(isA<FileUploadOfflineException>()),
    );
    final operation = queue.pending.single;
    final staged = File(operation.data['filePath'] as String);

    await service.discardQueued(operation);

    expect(queue.all, isEmpty);
    expect(staged.existsSync(), isFalse);
  });
}
