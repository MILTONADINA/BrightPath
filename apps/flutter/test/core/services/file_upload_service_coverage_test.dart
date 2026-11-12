import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart'
    show syncQueueProvider;
import 'package:brightpath/core/services/file_upload_service.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';
import '../offline/sync_service_test_helpers.dart' show InMemorySyncQueueLock;

/// Additional coverage for [FileUploadService].
///
/// The existing `file_upload_service_test.dart` only checks the data classes
/// and the exception types. This file drives the *offline* branch of
/// [FileUploadService.upload] end-to-end with a real [SyncQueueManager] backed
/// by [FakeSecureStorage], plus the provider wiring via [ProviderContainer].
///
/// The online success path (steps 1-3 of the upload protocol) is intentionally
/// NOT exercised here: step 2 ([FileUploadHttp.putToStorage]) uses a static
/// `Dio` instance that performs a real network PUT to Supabase Storage, which
/// is not stubbable from a unit test. We cover everything reachable without
/// touching the real network.

/// ApiClient that never reaches the network. The offline path of
/// [FileUploadService.upload] returns before any HTTP call, so these overrides
/// exist only to guarantee that *if* they were ever hit the test would fail
/// loudly rather than make a real request.
class _RecordingApiClient extends ApiClient {
  final List<String> calls = [];

  _RecordingApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    throw StateError('network must not be reached in the offline path');
  }
}

/// Fake AuthNotifier returning a fixed AuthState so `build()` never reaches
/// Supabase.instance. The real [fileUploadServiceProvider] reads
/// `ref.read(authProvider).user?.id` when stamping a queued offline op; with no
/// `user` the op is left unstamped (which these provider tests don't assert on —
/// the per-user stamp itself is covered via `buildService(currentUserId:)`).
class _FakeAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-test',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
        user: User(
          id: 'user-test',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
}

class _SupportPathProvider extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _SupportPathProvider(this.path);

  final String path;

  @override
  Future<String?> getApplicationSupportPath() async => path;
}

/// Builds a [FileUploadService] with a real, in-memory-backed sync queue.
/// [reconcile] (R74) is injected so we can observe whether a replay's URL
/// write-back fires WITHOUT touching the real reconcile network calls.
Future<
    ({
      FileUploadService service,
      SyncQueueManager queue,
      _RecordingApiClient api
    })> buildService({
  required bool online,
  FileUploadReconcile? reconcile,
  String? currentUserId = 'user-test',
  String? currentTenantId = 'tenant-test',
}) async {
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  final api = _RecordingApiClient();
  final service = FileUploadService(
    // Feature 27 FR-003: test admits the offline upload (V1 admits none).
    requireOfflineAdmission: (_) {},
    apiClient: api,
    isOnline: () => online,
    syncQueue: queue,
    reconcile: reconcile,
    currentUserId: () => currentUserId,
    currentTenantId: () => currentTenantId,
  );
  return (service: service, queue: queue, api: api);
}

File _makeTempFile(String name, {String contents = 'hello world'}) {
  final file =
      File('${Directory.systemTemp.path}${Platform.pathSeparator}$name');
  file.writeAsStringSync(contents);
  addTearDown(() {
    if (file.existsSync()) file.deleteSync();
  });
  return file;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late PathProviderPlatform originalPathProvider;
  late Directory outboxSupport;

  setUp(() async {
    originalPathProvider = PathProviderPlatform.instance;
    outboxSupport =
        await Directory.systemTemp.createTemp('brightpath_upload_coverage_');
    PathProviderPlatform.instance = _SupportPathProvider(outboxSupport.path);
  });

  tearDown(() async {
    PathProviderPlatform.instance = originalPathProvider;
    if (outboxSupport.existsSync()) {
      await outboxSupport.delete(recursive: true);
    }
  });

  group('FileUploadService.upload — offline branch', () {
    test('throws FileUploadOfflineException when offline', () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_offline.txt');

      await expectLater(
        ctx.service.upload(file),
        throwsA(isA<FileUploadOfflineException>()),
      );
    });

    test('offline error message mentions the upload was queued', () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_offline_msg.txt');

      try {
        await ctx.service.upload(file);
        fail('expected FileUploadOfflineException');
      } on FileUploadOfflineException catch (e) {
        expect(e.message, contains('queued'));
        expect(e.toString(), contains('FileUploadException'));
      }
    });

    test('never hits the network when offline', () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_no_net.txt');

      try {
        await ctx.service.upload(file);
      } catch (_) {
        // expected — offline exception
      }
      expect(ctx.api.calls, isEmpty);
    });

    test('queues exactly one SyncOperation for retry', () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_queue_one.txt');

      try {
        await ctx.service.upload(file);
      } catch (_) {/* expected */}

      expect(ctx.queue.pending, hasLength(1));
      expect(ctx.queue.pendingCount, 1);
    });

    test('queued operation has the expected shape', () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_shape.txt');

      try {
        await ctx.service.upload(file);
      } catch (_) {/* expected */}

      final op = ctx.queue.pending.single;
      expect(op.id, startsWith('upload_'));
      expect(op.type, SyncOperationType.create);
      expect(op.table, 'file_uploads');
      expect(op.entityId, op.id);
      expect(op.tenantId, 'tenant-test');
      expect(op.status, SyncStatus.pending);
      final staged = File(op.data['filePath'] as String);
      expect(staged.path, isNot(file.path));
      expect(staged.readAsStringSync(), 'hello world');
    });

    // F-008: a queued offline upload must carry its creator's user id so the
    // sync drain fences it per-user on a shared device.
    test('stamps the current session user id onto the queued op', () async {
      final ctx = await buildService(online: false, currentUserId: 'user-42');
      final file = _makeTempFile('coverage_user_stamp.txt');

      try {
        await ctx.service.upload(file);
      } catch (_) {/* expected offline */}

      expect(ctx.queue.pending.single.userId, 'user-42');
    });

    test('rejects an upload while session ownership is unavailable', () async {
      final ctx = await buildService(online: false, currentUserId: null);
      final file = _makeTempFile('coverage_no_user.txt');

      await expectLater(ctx.service.upload(file), throwsStateError);

      expect(ctx.queue.pending, isEmpty);
      expect(
        Directory(outboxSupport.path).listSync(recursive: true),
        isEmpty,
      );
    });

    test('omits context key from queued data when context is null', () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_no_context.txt');

      try {
        await ctx.service.upload(file);
      } catch (_) {/* expected */}

      final op = ctx.queue.pending.single;
      expect(op.data.containsKey('context'), isFalse);
    });

    test('includes context key in queued data when context is provided',
        () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_with_context.txt');

      try {
        await ctx.service.upload(file, context: 'message');
      } catch (_) {/* expected */}

      final op = ctx.queue.pending.single;
      expect(op.data['context'], 'message');
      expect(op.data['filePath'], isNot(file.path));
      expect(File(op.data['filePath'] as String).existsSync(), isTrue);
    });

    test('queues even when an onProgress callback is supplied', () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_progress.txt');
      var progressCalls = 0;

      try {
        await ctx.service.upload(
          file,
          context: 'profile',
          onProgress: (_) => progressCalls++,
        );
      } catch (_) {/* expected */}

      // Offline path returns before any byte transfer, so progress never fires.
      expect(progressCalls, 0);
      expect(ctx.queue.pending, hasLength(1));
      expect(ctx.queue.pending.single.data['context'], 'profile');
    });

    test('two offline uploads of the same file queue distinct operations',
        () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_reused.txt');

      for (var i = 0; i < 2; i++) {
        try {
          await ctx.service.upload(file);
        } catch (_) {/* expected */}
      }

      expect(ctx.queue.pending, hasLength(2));
      final entityIds = ctx.queue.pending.map((o) => o.entityId).toSet();
      expect(entityIds, hasLength(2));
      expect(
        ctx.queue.pending.every((op) => op.entityId == op.id),
        isTrue,
      );
      expect(
        ctx.queue.pending.map((op) => op.data['filePath']).toSet(),
        hasLength(2),
      );
      expect(
        ctx.queue.pending.every(
          (op) =>
              op.data['filePath'] != file.path &&
              File(op.data['filePath'] as String).existsSync(),
        ),
        isTrue,
      );
    });
  });

  group('FileUploadService.replayQueued — R4-05', () {
    test('throws when the queued op has no filePath (cannot replay)', () async {
      final ctx = await buildService(online: true);
      final op = SyncOperation(
        id: 'upload_bad',
        type: SyncOperationType.create,
        table: 'file_uploads',
        entityId: 'x',
        tenantId: '',
        data: const {'context': 'message'}, // no filePath
      );

      await expectLater(
        ctx.service.replayQueued(op),
        throwsA(isA<FileUploadNonRetryableException>()),
      );
      // Never reached the network — the guard fires first.
      expect(ctx.api.calls, isEmpty);
    });

    test(
        'throws NON-retryable (not silent) when the source file is gone — '
        'R4-44 no silent data loss', () async {
      final ctx = await buildService(online: true);
      final op = SyncOperation(
        id: 'upload_missing',
        type: SyncOperationType.create,
        table: 'file_uploads',
        entityId: '/does/not/exist.jpg',
        tenantId: '',
        data: const {'filePath': '/does/not/exist.jpg', 'context': 'message'},
      );

      // File missing → unrecoverable. Before R4-44 this returned silently and
      // the drain dropped the op (silent attachment loss). Now it throws a
      // NON-retryable signal so the drain can dead-letter it instead.
      await expectLater(
        ctx.service.replayQueued(op),
        throwsA(isA<FileUploadNonRetryableException>()),
      );
      // Still never hits the network — nothing to upload.
      expect(ctx.api.calls, isEmpty);
    });

    test(
        'R74: a malformed op short-circuits BEFORE reconcile — the write-back '
        'never fires on an op that could not upload', () async {
      var reconcileCalls = 0;
      final ctx = await buildService(
        online: true,
        reconcile: (_, __) async => reconcileCalls++,
      );
      final op = SyncOperation(
        id: 'upload_bad2',
        type: SyncOperationType.create,
        table: 'file_uploads',
        entityId: 'x',
        tenantId: '',
        data: const {'context': 'message'}, // no filePath → cannot upload
      );

      await expectLater(
        ctx.service.replayQueued(op),
        throwsA(isA<FileUploadNonRetryableException>()),
      );
      // No successful upload ⇒ no URL to reconcile ⇒ reconcile must NOT run.
      expect(reconcileCalls, 0);
    });
  });

  group('FileUploadService — R74 self-describing offline upload', () {
    test('flattens the reconcile context into the queued op data', () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_reconcile_ctx.txt');

      try {
        await ctx.service.upload(
          file,
          context: 'message',
          reconcileContext: const {
            'conversationId': 'conv-77',
            'clientMessageId': 'user-1_900',
            'content': '',
          },
        );
      } catch (_) {/* expected offline */}

      // The queued op now carries enough context to reconcile on replay —
      // the server URL can be written back into THIS conversation's message.
      final op = ctx.queue.pending.single;
      expect(op.data['filePath'], isNot(file.path));
      expect(File(op.data['filePath'] as String).existsSync(), isTrue);
      expect(op.data['context'], 'message');
      expect(op.data['conversationId'], 'conv-77');
      expect(op.data['clientMessageId'], 'user-1_900');
    });

    test('omits reconcile keys when no reconcile context is supplied',
        () async {
      final ctx = await buildService(online: false);
      final file = _makeTempFile('coverage_no_reconcile.txt');

      try {
        await ctx.service.upload(file, context: 'message');
      } catch (_) {/* expected offline */}

      final op = ctx.queue.pending.single;
      expect(op.data.containsKey('conversationId'), isFalse);
      expect(op.data.containsKey('clientMessageId'), isFalse);
    });
  });

  group('fileUploadServiceProvider', () {
    test('builds a FileUploadService from its dependency providers', () {
      final api = _RecordingApiClient();
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );

      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          isOnlineProvider.overrideWithValue(false),
          syncQueueProvider.overrideWithValue(queue),
        ],
      );
      addTearDown(container.dispose);

      final service = container.read(fileUploadServiceProvider);
      expect(service, isA<FileUploadService>());
    });

    test('provider-built service follows the offline path and queues',
        () async {
      final api = _RecordingApiClient();
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();

      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          isOnlineProvider.overrideWithValue(false),
          syncQueueProvider.overrideWithValue(queue),
          // The queue path reads authProvider to stamp userId — fake it so
          // build() never reaches the uninitialised Supabase instance.
          authProvider.overrideWith(_FakeAuthNotifier.new),
          // Feature 27 FR-003: V1 admits no offline upload; admit it here.
          nativeOfflineBoundaryProvider
              .overrideWithValue(admitAllCatalogueBoundary),
        ],
      );
      addTearDown(container.dispose);

      final service = container.read(fileUploadServiceProvider);
      final file = _makeTempFile('coverage_provider.txt');

      await expectLater(
        service.upload(file, context: 'assignment'),
        throwsA(isA<FileUploadOfflineException>()),
      );
      expect(queue.pending, hasLength(1));
      expect(queue.pending.single.data['context'], 'assignment');
      expect(api.calls, isEmpty);
    });

    test('isOnlineProvider=true wiring does not affect offline-path coverage',
        () {
      // Smoke check that the provider can be constructed with online=true too;
      // we do not call upload() here because the success path performs real I/O.
      final api = _RecordingApiClient();
      final queue = SyncQueueManager(
        storage: FakeSecureStorage(),
        lock: InMemorySyncQueueLock(),
      );

      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          isOnlineProvider.overrideWithValue(true),
          syncQueueProvider.overrideWithValue(queue),
        ],
      );
      addTearDown(container.dispose);

      expect(
        container.read(fileUploadServiceProvider),
        isA<FileUploadService>(),
      );
    });
  });

  group('re-exported types', () {
    test('UploadResult / UploadProgress / exceptions are reachable via export',
        () {
      const r = UploadResult(fileUrl: 'u', fileId: 'f');
      const p = UploadProgress(fraction: 0.25, sent: 1, total: 4);
      const e = FileUploadException('boom');
      const o = FileUploadOfflineException('queued');

      expect(r.fileId, 'f');
      expect(p.total, 4);
      expect(e, isA<FileUploadException>());
      expect(o, isA<FileUploadException>());
    });
  });
}
