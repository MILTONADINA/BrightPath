import 'dart:io';
import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_replay_scope.dart';
import 'package:brightpath/core/services/file_upload_service.dart';

import '../../helpers/fake_secure_storage.dart';
import '../offline/sync_service_test_helpers.dart' show InMemorySyncQueueLock;

class _PresignFailureApiClient extends ApiClient {
  _PresignFailureApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) {
    throw DioException(
      requestOptions: RequestOptions(path: path),
      type: DioExceptionType.connectionError,
      message: '3G dropped before presign',
    );
  }
}

class _CommittedDropApiClient extends ApiClient {
  _CommittedDropApiClient({
    required this.uploadUrl,
    required this.wasCommitted,
  }) : super(storage: FakeSecureStorage());

  final String uploadUrl;
  final bool Function() wasCommitted;
  int confirmCalls = 0;

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    if (path == '/files/upload-url') {
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: <String, dynamic>{
          'reservationId': 'reservation-response-lost',
          'uploadUrl': uploadUrl,
          'expiresIn': 600,
        } as T,
      );
    }
    if (path == '/files/confirm') {
      confirmCalls++;
      if (!wasCommitted()) {
        throw DioException.badResponse(
          statusCode: 404,
          requestOptions: RequestOptions(path: path),
          response: Response<Map<String, dynamic>>(
            requestOptions: RequestOptions(path: path),
            statusCode: 404,
            data: const {
              'error': {'code': 'FILE.NOT_FOUND'},
            },
          ),
        );
      }
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 201,
        data: <String, dynamic>{'id': 'response-lost-file-id'} as T,
      );
    }
    throw StateError('Unexpected POST $path');
  }

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{
        'signedUrl': 'https://files.example.test/response-lost',
      } as T,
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

class _CheckpointProtocol implements FileUploadProtocol {
  _CheckpointProtocol({
    this.failConfirmOnce = false,
    this.failFetchOnce = false,
    this.emptySignedUrlFetches = 0,
    this.failPutOnce = false,
    this.missingOnFirstConfirm = false,
    this.expireFirstReservation = false,
    this.rejectFirstRetryAsExpired = false,
    this.missingErrorCode = 'FILE.NOT_FOUND',
    this.rejectOnFetch = false,
  });

  /// INV-STORAGE-004: the server's inspection rejected the confirmed bytes.
  final bool rejectOnFetch;

  final bool failConfirmOnce;
  final bool failFetchOnce;
  final int emptySignedUrlFetches;
  final bool failPutOnce;
  final bool missingOnFirstConfirm;
  final bool expireFirstReservation;
  final bool rejectFirstRetryAsExpired;
  final String missingErrorCode;
  void Function()? beforeUpload;
  void Function(String step)? onStep;
  int reserveCalls = 0;
  int uploadCalls = 0;
  int confirmCalls = 0;
  int fetchCalls = 0;
  final List<String> putPaths = [];

  @override
  Future<FileUploadCheckpoint> reserve(
    File file, {
    String? context,
    bool preserveDioException = false,
  }) async {
    onStep?.call('reserve');
    reserveCalls++;
    return FileUploadCheckpoint(
      reservationId:
          reserveCalls == 1 ? 'reservation-1' : 'reservation-$reserveCalls',
      category: 'chat_attachment',
      fileName: 'camera.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: await file.length(),
      uploadUrl: 'https://storage.example.test/upload',
      uploadUrlExpiresAt: expireFirstReservation && reserveCalls == 1
          ? 0
          : DateTime.now()
              .add(const Duration(minutes: 10))
              .millisecondsSinceEpoch,
    );
  }

  @override
  Future<void> put(
    File file,
    FileUploadCheckpoint checkpoint, {
    void Function(UploadProgress)? onProgress,
    bool preserveDioException = false,
  }) async {
    onStep?.call('put');
    beforeUpload?.call();
    uploadCalls++;
    // Opaque reservation ids only: a checkpoint never carries a provider path.
    putPaths.add(checkpoint.reservationId ?? checkpoint.path!);
    if (failPutOnce && uploadCalls == 1) {
      throw DioException(
        requestOptions: RequestOptions(path: checkpoint.uploadUrl!),
        type: DioExceptionType.connectionError,
        message: 'connection closed before PUT response',
      );
    }
    if (rejectFirstRetryAsExpired && uploadCalls == 2) {
      throw DioException.badResponse(
        statusCode: 403,
        requestOptions: RequestOptions(path: checkpoint.uploadUrl!),
        response: Response<void>(
          requestOptions: RequestOptions(path: checkpoint.uploadUrl!),
          statusCode: 403,
        ),
      );
    }
  }

  @override
  Future<String> confirm(
    FileUploadCheckpoint checkpoint, {
    bool preserveDioException = false,
  }) async {
    onStep?.call('confirm');
    confirmCalls++;
    if (missingOnFirstConfirm && confirmCalls == 1) {
      throw DioException.badResponse(
        statusCode: 404,
        requestOptions: RequestOptions(path: '/files/confirm'),
        response: Response<Map<String, dynamic>>(
          requestOptions: RequestOptions(path: '/files/confirm'),
          statusCode: 404,
          data: {
            'error': {'code': missingErrorCode},
          },
        ),
      );
    }
    if (failConfirmOnce && confirmCalls == 1) {
      throw DioException(
        requestOptions: RequestOptions(path: '/files/confirm'),
        type: DioExceptionType.connectionError,
        message: 'response lost after PUT',
      );
    }
    return 'confirmed-file-id';
  }

  @override
  Future<String> fetchSignedUrl(
    String fileId, {
    bool preserveDioException = false,
  }) async {
    onStep?.call('fetch');
    fetchCalls++;
    if (rejectOnFetch) {
      throw const FileUploadRejectedException('rejected by inspection');
    }
    if (failFetchOnce && fetchCalls == 1) {
      throw DioException(
        requestOptions: RequestOptions(path: '/files/$fileId'),
        type: DioExceptionType.connectionError,
        message: 'response lost after confirm',
      );
    }
    if (fetchCalls <= emptySignedUrlFetches) return '';
    return 'https://files.example.test/signed';
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late PathProviderPlatform originalPathProvider;
  late Directory sandbox;

  setUp(() async {
    originalPathProvider = PathProviderPlatform.instance;
    sandbox =
        await Directory.systemTemp.createTemp('brightpath_online_upload_');
    PathProviderPlatform.instance = _SupportPathProvider(sandbox.path);
  });

  tearDown(() async {
    PathProviderPlatform.instance = originalPathProvider;
    if (sandbox.existsSync()) await sandbox.delete(recursive: true);
  });

  test('online presign drop leaves a staged durable operation for replay',
      () async {
    final source = File('${sandbox.path}/camera.jpg')
      ..writeAsBytesSync(const [9, 8, 7, 6]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadException>()),
    );

    final operation = queue.pending.single;
    final staged = File(operation.data['filePath'] as String);
    expect(staged.path, isNot(source.path));
    expect(staged.readAsBytesSync(), const [9, 8, 7, 6]);
  });

  test('foreground protocol and reconciliation run in the captured owner scope',
      () async {
    final source = File('${sandbox.path}/scope.jpg')
      ..writeAsBytesSync(const [1, 2, 3]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final seenSteps = <String>[];
    final protocol = _CheckpointProtocol()
      ..onStep = (step) {
        final scope = currentSyncReplayScope;
        expect(scope, isNotNull);
        expect(scope!.tenantId, 'tenant-a');
        expect(scope.userId, 'user-a');
        seenSteps.add(step);
      };
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-a',
      currentUserId: () => 'user-a',
      protocol: protocol,
      reconcile: (_, __) async {
        final scope = currentSyncReplayScope;
        expect(scope, isNotNull);
        expect(scope!.tenantId, 'tenant-a');
        expect(scope.userId, 'user-a');
        seenSteps.add('reconcile');
      },
    );

    await service.upload(
      source,
      reconcileContext: const {'conversationId': 'conversation-a'},
    );

    expect(seenSteps, isNotEmpty);
    expect(seenSteps, ['reserve', 'put', 'confirm', 'fetch', 'reconcile']);
  });

  test('account switch during staging pauses A upload before transfer',
      () async {
    final source = File('${sandbox.path}/switch.jpg')
      ..writeAsBytesSync(const [4, 5, 6]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final directoryRequested = Completer<void>();
    final releaseDirectory = Completer<Directory>();
    final protocol = _CheckpointProtocol();
    var tenantId = 'tenant-a';
    var userId = 'user-a';
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => tenantId,
      currentUserId: () => userId,
      protocol: protocol,
      outbox: FileUploadOutbox(
        directory: () {
          if (!directoryRequested.isCompleted) directoryRequested.complete();
          return releaseDirectory.future;
        },
      ),
    );

    final upload = service.upload(source);
    await directoryRequested.future;
    tenantId = 'tenant-b';
    userId = 'user-b';
    releaseDirectory.complete(sandbox);

    await expectLater(upload, throwsA(isA<FileUploadOfflineException>()));
    expect(protocol.reserveCalls, 0);
    expect(queue.all, hasLength(1));
    expect(queue.all.single.tenantId, 'tenant-a');
    expect(queue.all.single.userId, 'user-a');
    expect(queue.all.single.status, SyncStatus.pending);
  });

  test('confirm drop resumes from uploaded checkpoint without another PUT',
      () async {
    final source = File('${sandbox.path}/confirm-drop.jpg')
      ..writeAsBytesSync(const [1, 3, 5, 7]);
    final storage = FakeSecureStorage();
    final queue = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(failConfirmOnce: true)
      ..beforeUpload = () {
        expect(queue.all.single.status, SyncStatus.syncing);
      };
    var reconcileCalls = 0;
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async => reconcileCalls++,
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );

    final restartedQueue = SyncQueueManager(
      storage: storage,
      lock: InMemorySyncQueueLock(),
    );
    await restartedQueue.init();
    final operation = restartedQueue.pending.single;
    final staged = File(operation.data['filePath'] as String);
    expect(operation.data['uploadReservationId'], 'reservation-1');
    expect(operation.data.containsKey('uploadUrl'), isFalse);
    expect(operation.data.containsKey('confirmedFileId'), isFalse);
    expect(protocol.uploadCalls, 1);
    expect(staged.existsSync(), isTrue);

    final restartedService = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: restartedQueue,
      protocol: protocol,
      reconcile: (_, __) async => reconcileCalls++,
    );
    await restartedService.replayQueued(operation);

    expect(
      protocol.uploadCalls,
      1,
      reason: 'the PUT checkpoint must be reused',
    );
    expect(protocol.confirmCalls, 2);
    expect(protocol.fetchCalls, 1);
    expect(reconcileCalls, 1);
    expect(staged.existsSync(), isFalse);
  });

  test('signed-url drop resumes from confirmed checkpoint without PUT/confirm',
      () async {
    final source = File('${sandbox.path}/signed-url-drop.jpg')
      ..writeAsBytesSync(const [2, 4, 6, 8]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(failFetchOnce: true);
    var reconcileCalls = 0;
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async => reconcileCalls++,
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );

    final operation = queue.pending.single;
    final staged = File(operation.data['filePath'] as String);
    expect(operation.data['confirmedFileId'], 'confirmed-file-id');
    expect(protocol.uploadCalls, 1);
    expect(protocol.confirmCalls, 1);

    await service.replayQueued(operation);

    expect(protocol.uploadCalls, 1);
    expect(protocol.confirmCalls, 1);
    expect(protocol.fetchCalls, 2);
    expect(reconcileCalls, 1);
    expect(staged.existsSync(), isFalse);
  });

  test('definite pre-commit PUT failure retries the reserved path', () async {
    final source = File('${sandbox.path}/pre-commit-drop.jpg')
      ..writeAsBytesSync(const [1, 0, 1, 0]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(
      failPutOnce: true,
      missingOnFirstConfirm: true,
    );
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async {},
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    final operation = queue.pending.single;
    final staged = File(operation.data['filePath'] as String);
    expect(operation.data['uploadPutAcknowledged'], isFalse);

    await service.replayQueued(operation);

    expect(protocol.reserveCalls, 1);
    expect(protocol.uploadCalls, 2);
    expect(protocol.confirmCalls, 2);
    expect(protocol.putPaths.toSet(), {'reservation-1'});
    expect(staged.existsSync(), isFalse);
  });

  test('expired uncommitted reservation is replaced before retrying PUT',
      () async {
    final source = File('${sandbox.path}/expired-reservation.jpg')
      ..writeAsBytesSync(const [2, 7, 1, 8]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(
      failPutOnce: true,
      missingOnFirstConfirm: true,
      expireFirstReservation: true,
    );
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async {},
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    final operation = queue.pending.single;

    await service.replayQueued(operation);

    expect(protocol.reserveCalls, 2);
    expect(protocol.uploadCalls, 2);
    expect(protocol.confirmCalls, 2);
    expect(protocol.putPaths, ['reservation-1', 'reservation-2']);
    expect(queue.all.single.data['uploadReservationId'], 'reservation-2');
    expect(queue.all.single.data.containsKey('uploadUrl'), isFalse);
  });

  test('server-rejected reservation is renewed despite a future local expiry',
      () async {
    final source = File('${sandbox.path}/clock-shifted-reservation.jpg')
      ..writeAsBytesSync(const [1, 6, 1, 8]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(
      failPutOnce: true,
      missingOnFirstConfirm: true,
      rejectFirstRetryAsExpired: true,
    );
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async {},
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    await service.replayQueued(queue.pending.single);

    expect(protocol.reserveCalls, 2);
    expect(protocol.uploadCalls, 3);
    expect(protocol.confirmCalls, 2);
    expect(protocol.putPaths.last, 'reservation-2');
  });

  test('an arbitrary confirm 404 never authorizes a second PUT', () async {
    final source = File('${sandbox.path}/arbitrary-confirm-404.jpg')
      ..writeAsBytesSync(const [4, 2]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(
      failPutOnce: true,
      missingOnFirstConfirm: true,
      missingErrorCode: 'ROUTE.NOT_FOUND',
    );
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async {},
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    await expectLater(
      service.replayQueued(queue.pending.single),
      throwsA(isA<DioException>()),
    );

    expect(protocol.reserveCalls, 1);
    expect(protocol.uploadCalls, 1);
  });

  test(
      'a restart loses the transient capability: replay probes the reservation '
      'and reserves afresh instead of reusing a bearer URL', () async {
    final source = File('${sandbox.path}/restart-lost-capability.jpg')
      ..writeAsBytesSync(const [4, 4, 4, 4]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(
      failPutOnce: true,
      missingOnFirstConfirm: true,
    );
    FileUploadService build() => FileUploadService(
          apiClient: _PresignFailureApiClient(),
          isOnline: () => true,
          syncQueue: queue,
          currentTenantId: () => 'tenant-1',
          currentUserId: () => 'user-1',
          protocol: protocol,
          reconcile: (_, __) async {},
        );

    await expectLater(
      build().upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    final operation = queue.pending.single;
    expect(operation.data['uploadReservationId'], 'reservation-1');
    expect(operation.data.containsKey('uploadUrl'), isFalse);

    // A new service instance models a process restart: no live capability.
    await build().replayQueued(operation);

    expect(protocol.confirmCalls, 2); // probe (404) + final confirm
    expect(protocol.reserveCalls, 2); // no bearer URL to reuse -> re-reserve
    expect(protocol.uploadCalls, 2);
    expect(protocol.putPaths, ['reservation-1', 'reservation-2']);
    // Replay leaves queue completion to the sync drain; the durable row now
    // names the renewed reservation and the confirmed file, never a URL.
    final replayed = queue.all.single.data;
    expect(replayed['uploadReservationId'], 'reservation-2');
    expect(replayed['confirmedFileId'], isNotNull);
    expect(replayed.containsKey('uploadUrl'), isFalse);
  });

  test('legacy post-PUT checkpoint confirms without sending bytes again',
      () async {
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol();
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async {},
    );
    final operation = SyncOperation(
      id: 'legacy-upload',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: 'legacy-upload',
      tenantId: 'tenant-1',
      data: const {
        'filePath': '/non-owned/legacy.jpg',
        'uploadedPath': 'tenant/uploads/legacy.jpg',
        'uploadCategory': 'chat_attachment',
        'uploadFileName': 'legacy.jpg',
        'uploadMimeType': 'image/jpeg',
        'uploadSizeBytes': 4,
      },
    );

    await service.replayQueued(operation);

    expect(protocol.reserveCalls, 0);
    expect(protocol.uploadCalls, 0);
    expect(protocol.confirmCalls, 1);
  });

  test('missing signed URL retains confirmed checkpoint and staged bytes',
      () async {
    final source = File('${sandbox.path}/missing-signed-url.jpg')
      ..writeAsBytesSync(const [8, 6, 4, 2]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(emptySignedUrlFetches: 1);
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async {},
    );

    // INV-STORAGE-004: confirmed but still being inspected is RETRYABLE — the
    // foreground caller is told it is queued, and no retry is spent.
    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );

    final operation = queue.pending.single;
    final staged = File(operation.data['filePath'] as String);
    expect(operation.status, SyncStatus.pending);
    expect(operation.retries, 0);
    expect(operation.lastError, contains('not ready'));
    expect(operation.data['confirmedFileId'], 'confirmed-file-id');
    expect(protocol.uploadCalls, 1);
    expect(protocol.confirmCalls, 1);
    expect(protocol.fetchCalls, 1);
    expect(staged.existsSync(), isTrue);

    await service.replayQueued(operation);

    expect(protocol.uploadCalls, 1);
    expect(protocol.confirmCalls, 1);
    expect(protocol.fetchCalls, 2);
    expect(staged.existsSync(), isFalse);
  });

  test('a still-quarantined file on replay stays retryable and re-checks only',
      () async {
    final source = File('${sandbox.path}/still-pending.jpg')
      ..writeAsBytesSync(const [5, 5, 5]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(emptySignedUrlFetches: 2);
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async {},
    );
    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    final operation = queue.pending.single;

    // The drain classifies this as a retryable failure (not a dead-letter).
    await expectLater(
      service.replayQueued(operation),
      throwsA(
        isA<FileUploadNotReadyException>().having(
          (e) => e,
          'not terminal',
          isNot(isA<FileUploadNonRetryableException>()),
        ),
      ),
    );
    expect(protocol.uploadCalls, 1);
    expect(protocol.confirmCalls, 1);
    expect(protocol.fetchCalls, 2);
    expect(queue.all.single.data['confirmedFileId'], 'confirmed-file-id');
  });

  test('a file rejected by inspection dead-letters the foreground upload',
      () async {
    final source = File('${sandbox.path}/rejected.jpg')
      ..writeAsBytesSync(const [6, 6, 6]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final protocol = _CheckpointProtocol(rejectOnFetch: true);
    var reconcileCalls = 0;
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async => reconcileCalls++,
    );
    await expectLater(
      service.upload(
        source,
        context: 'message',
        reconcileContext: const {
          'conversationId': 'conversation-1',
          'clientMessageId': 'message-1',
        },
      ),
      throwsA(isA<FileUploadRejectedException>()),
    );
    expect(queue.all.single.status, SyncStatus.failed);
    expect(reconcileCalls, 0);
  });

  test(
      'online success completes its claimed operation and removes staged bytes',
      () async {
    final source = File('${sandbox.path}/success.jpg')
      ..writeAsBytesSync(const [1, 2, 1, 2]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    late File staged;
    final protocol = _CheckpointProtocol()
      ..beforeUpload = () {
        final operation = queue.all.single;
        expect(operation.status, SyncStatus.syncing);
        staged = File(operation.data['filePath'] as String);
        expect(staged.existsSync(), isTrue);
      };
    var reconcileCalls = 0;
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: protocol,
      reconcile: (_, __) async => reconcileCalls++,
    );

    final result = await service.upload(
      source,
      context: 'message',
      reconcileContext: const {
        'conversationId': 'conversation-1',
        'clientMessageId': 'message-1',
      },
    );

    expect(result.fileId, 'confirmed-file-id');
    expect(queue.all, isEmpty);
    expect(staged.existsSync(), isFalse);
    expect(
      reconcileCalls,
      1,
      reason: 'durable reconciliation must not depend on a mounted caller',
    );
  });

  test('online success without reconcile metadata preserves caller ownership',
      () async {
    final source = File('${sandbox.path}/caller-owned.jpg')
      ..writeAsBytesSync(const [3, 1, 4]);
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    var reconcileCalls = 0;
    final service = FileUploadService(
      apiClient: _PresignFailureApiClient(),
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      protocol: _CheckpointProtocol(),
      reconcile: (_, __) async => reconcileCalls++,
    );

    final result = await service.upload(source, context: 'assignment');

    expect(result.fileId, 'confirmed-file-id');
    expect(reconcileCalls, 0);
    expect(queue.all, isEmpty);
  });

  test('lost PUT response confirms committed bytes without a duplicate PUT',
      () async {
    final originalHttpOverrides = HttpOverrides.current;
    HttpOverrides.global = null;
    addTearDown(() => HttpOverrides.global = originalHttpOverrides);
    final source = File('${sandbox.path}/response-lost.jpg')
      ..writeAsBytesSync(const [9, 2, 6, 5]);
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    addTearDown(() => server.close(force: true));
    var putCalls = 0;
    var committed = false;
    server.listen((request) async {
      putCalls++;
      await request.drain<void>();
      if (putCalls == 1) {
        committed = true;
        final socket = await request.response.detachSocket();
        socket.destroy();
        return;
      }
      request.response.statusCode = HttpStatus.conflict;
      await request.response.close();
    });

    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final api = _CommittedDropApiClient(
      uploadUrl: 'http://${server.address.address}:${server.port}/upload',
      wasCommitted: () => committed,
    );
    var reconcileCalls = 0;
    final service = FileUploadService(
      apiClient: api,
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-1',
      currentUserId: () => 'user-1',
      reconcile: (_, __) async => reconcileCalls++,
    );

    await expectLater(
      service.upload(
        source,
        context: 'message',
        reconcileContext: const {
          'conversationId': 'conversation-1',
          'clientMessageId': 'response-lost-message',
        },
      ),
      throwsA(isA<FileUploadException>()),
    );
    final operation = queue.pending.single;
    final staged = File(operation.data['filePath'] as String);

    await service.replayQueued(operation);

    expect(putCalls, 1, reason: 'ambiguous bytes must be probed, not resent');
    expect(api.confirmCalls, 1);
    expect(reconcileCalls, 1);
    expect(staged.existsSync(), isFalse);
  });
}
