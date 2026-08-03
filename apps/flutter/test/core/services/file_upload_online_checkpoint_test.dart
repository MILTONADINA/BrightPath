import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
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
  });

  final bool failConfirmOnce;
  final bool failFetchOnce;
  final int emptySignedUrlFetches;
  void Function()? beforeUpload;
  int uploadCalls = 0;
  int confirmCalls = 0;
  int fetchCalls = 0;

  @override
  Future<FileUploadCheckpoint> uploadBytes(
    File file, {
    void Function(UploadProgress)? onProgress,
    String? context,
    bool preserveDioException = false,
  }) async {
    beforeUpload?.call();
    uploadCalls++;
    return FileUploadCheckpoint(
      path: 'tenant/uploads/stable-path.jpg',
      category: 'chat_attachment',
      fileName: 'camera.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: await file.length(),
    );
  }

  @override
  Future<String> confirm(
    FileUploadCheckpoint checkpoint, {
    bool preserveDioException = false,
  }) async {
    confirmCalls++;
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
    fetchCalls++;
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
    expect(operation.data['uploadedPath'], 'tenant/uploads/stable-path.jpg');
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
      protocol: protocol,
      reconcile: (_, __) async {},
    );

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadException>()),
    );

    final operation = queue.pending.single;
    final staged = File(operation.data['filePath'] as String);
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
      protocol: _CheckpointProtocol(),
      reconcile: (_, __) async => reconcileCalls++,
    );

    final result = await service.upload(source, context: 'assignment');

    expect(result.fileId, 'confirmed-file-id');
    expect(reconcileCalls, 0);
    expect(queue.all, isEmpty);
  });
}
