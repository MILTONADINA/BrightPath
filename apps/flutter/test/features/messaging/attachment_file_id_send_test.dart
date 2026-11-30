// Feature 09 FR-025 (features/feature-09-communication-moderation.md:100):
// chat attachments use the Feature 15 file lifecycle, never a URL. The send
// path carries `attachmentFileId` of a CONFIRMED file (reserve, transfer,
// confirm, send) and never an `attachmentUrl` key; a queued legacy intent that
// still carries `attachmentUrl` is quarantined, never replayed.
import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:brightpath/features/messaging/data/message_replay_dispatch.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock, kTestEnabledLegacyReplays, makeQueue;
import '../../helpers/fake_secure_storage.dart';

class _SupportPathProvider extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _SupportPathProvider(this.path);

  final String path;

  @override
  Future<String?> getApplicationSupportPath() async => path;
}

/// Records every request in order, with the lifecycle steps interleaved.
class _Api extends ApiClient {
  _Api(this.steps) : super(storage: FakeSecureStorage());

  final List<String> steps;
  final List<({String path, Map<String, dynamic> body})> posts = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    final body = Map<String, dynamic>.from(data as Map);
    posts.add((path: path, body: body));
    steps.add('POST $path');
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
      data: <String, dynamic>{
        'id': 'server-message',
        'conversationId': body['conversationId'],
        'sender': {'id': 'me'},
        'content': body['content'],
        'createdAt': '2026-11-29T08:00:00.000Z',
      } as T,
    );
  }
}

/// A protocol whose three file-lifecycle steps are recorded; no network.
class _LifecycleProtocol implements FileUploadProtocol {
  _LifecycleProtocol(this.steps);

  final List<String> steps;

  @override
  Future<FileUploadCheckpoint> reserve(
    File file, {
    String? context,
    bool preserveDioException = false,
  }) async {
    steps.add('reserve');
    return FileUploadCheckpoint(
      path: 'tenant/chat/picture.jpg',
      category: 'chat_attachment',
      fileName: 'picture.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: await file.length(),
      uploadUrl: 'https://storage.example.test/upload',
      uploadUrlExpiresAt:
          DateTime.now().add(const Duration(minutes: 5)).millisecondsSinceEpoch,
    );
  }

  @override
  Future<void> put(
    File file,
    FileUploadCheckpoint checkpoint, {
    void Function(UploadProgress)? onProgress,
    bool preserveDioException = false,
  }) async =>
      steps.add('transfer');

  @override
  Future<String> confirm(
    FileUploadCheckpoint checkpoint, {
    bool preserveDioException = false,
  }) async {
    steps.add('confirm');
    return '5b1c0c1e-6a4e-4d3c-9d0e-0a1b2c3d4e5f';
  }

  @override
  Future<String> fetchSignedUrl(
    String fileId, {
    bool preserveDioException = false,
  }) async {
    steps.add('fetch-signed-url');
    return 'https://files.example.test/signed/picture.jpg?token=short-lived';
  }
}

SyncOperation _legacyMessage() => SyncOperation(
      id: 'message_legacy-1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'legacy-1',
      tenantId: '',
      userId: 'user-1',
      data: const {
        'conversationId': 'conv-1',
        'content': 'queued before the file lifecycle',
        'clientMessageId': 'legacy-1',
        'contentType': 'image',
        'attachmentUrl': 'https://cdn.example.test/a.png',
      },
    );

SyncOperation _fileIdMessage() => SyncOperation(
      id: 'message_fresh-1',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'fresh-1',
      tenantId: '',
      userId: 'user-1',
      data: const {
        'conversationId': 'conv-1',
        'content': '',
        'clientMessageId': 'fresh-1',
        'contentType': 'image',
        'attachmentFileId': '5b1c0c1e-6a4e-4d3c-9d0e-0a1b2c3d4e5f',
      },
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('chat attachment send carries attachmentFileId, never a URL', () {
    test(
        'reserve, transfer, confirm, then one send body holding '
        'attachmentFileId of the confirmed file and no attachmentUrl key',
        () async {
      final steps = <String>[];
      final api = _Api(steps);
      final sandbox = Directory.systemTemp.createTempSync('bp_attach_');
      final originalPaths = PathProviderPlatform.instance;
      PathProviderPlatform.instance = _SupportPathProvider(sandbox.path);
      addTearDown(() {
        PathProviderPlatform.instance = originalPaths;
        sandbox.deleteSync(recursive: true);
      });
      final source = File('${sandbox.path}/picture.jpg')
        ..writeAsBytesSync(const [1, 2, 3, 4]);
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      final service = FileUploadService(
        requireOfflineAdmission: (_) {},
        apiClient: api,
        isOnline: () => true,
        syncQueue: queue,
        currentTenantId: () => 'tenant-1',
        currentUserId: () => 'user-1',
        protocol: _LifecycleProtocol(steps),
      );

      final result = await service.upload(
        source,
        context: 'message',
        reconcileContext: const {
          'context': 'message',
          'conversationId': 'conv-1',
          'clientMessageId': 'client-1',
          'content': '',
        },
      );

      expect(result.fileId, '5b1c0c1e-6a4e-4d3c-9d0e-0a1b2c3d4e5f');
      expect(
        steps.where((s) => s != 'fetch-signed-url').toList(),
        ['reserve', 'transfer', 'confirm', 'POST /messages'],
        reason: 'the send happens only after the file is confirmed',
      );
      final body = api.posts.single.body;
      expect(body['attachmentFileId'], result.fileId);
      expect(body.containsKey('attachmentUrl'), isFalse);
      expect(
        body.values.whereType<String>().where((v) => v.contains('http')),
        isEmpty,
        reason: 'no URL of any kind rides in the send body',
      );
    });

    test('MessagesRepository.sendMessage sends attachmentFileId only',
        () async {
      final api = _Api(<String>[]);

      await MessagesRepository(api).sendMessage(
        conversationId: 'conv-1',
        content: '',
        clientMessageId: 'client-2',
        contentType: 'image',
        attachmentFileId: '5b1c0c1e-6a4e-4d3c-9d0e-0a1b2c3d4e5f',
      );

      final body = api.posts.single.body;
      expect(body['attachmentFileId'], '5b1c0c1e-6a4e-4d3c-9d0e-0a1b2c3d4e5f');
      expect(body.containsKey('attachmentUrl'), isFalse);
    });

    test('a text send has neither attachment key', () async {
      final api = _Api(<String>[]);

      await MessagesRepository(api).sendMessage(
        conversationId: 'conv-1',
        content: 'hello',
        clientMessageId: 'client-3',
      );

      final body = api.posts.single.body;
      expect(body.containsKey('attachmentFileId'), isFalse);
      expect(body.containsKey('attachmentUrl'), isFalse);
    });

    test(
        'a queued legacy intent carrying attachmentUrl is quarantined and '
        'never sent; a file-id intent behind it still replays', () async {
      final api = _Api(<String>[]);
      final repository = MessagesRepository(api);
      final queue = await makeQueue([_legacyMessage(), _fileIdMessage()]);
      final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,
        messageReplay: (op) => replayMessageChannelOperation(repository, op),
      );

      await service.processQueue(force: true);

      expect(queue.quarantined.map((op) => op.id), ['message_legacy-1']);
      expect(
        queue.quarantined.single.data['attachmentUrl'],
        'https://cdn.example.test/a.png',
        reason: 'retained under its owner, never dropped',
      );
      expect(api.posts, hasLength(1));
      expect(api.posts.single.body['clientMessageId'], 'fresh-1');
      expect(
        api.posts.single.body['attachmentFileId'],
        '5b1c0c1e-6a4e-4d3c-9d0e-0a1b2c3d4e5f',
      );
      expect(api.posts.single.body.containsKey('attachmentUrl'), isFalse);
    });
  });
}
