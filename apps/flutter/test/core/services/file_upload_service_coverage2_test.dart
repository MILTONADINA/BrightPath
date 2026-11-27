// test/core/services/file_upload_service_coverage2_test.dart
//
// Second-pass coverage for FileUploadService — the failure-propagation paths of
// `upload()` plus the durable queue handoff before a presigned PUT.
//
// NOTE: Real storage success is not exercised here: FileUploadHttp.putToStorage
// uses its isolated Dio client. The sibling file_upload_online_checkpoint_test
// injects FileUploadProtocol and covers success, confirm loss, signed-URL loss,
// process restart, and resume-without-another-PUT deterministically. This suite
// retains the real HTTP wrapper's presign and refused-PUT failure coverage.
//
// What remains is fully deterministic: no DNS, no Supabase, and an injected
// application-support outbox. Step 1 and step 3 are served by a subclassed
// ApiClient returning canned Dio Responses; the only failures we assert
// short-circuit before (or fail inside) the transport without a 200 response.

import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/services/file_upload_service.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

/// ApiClient whose POSTs are answered from a per-path lookup table instead of
/// the network. Used to serve step 1 (`/files/upload-url`) and step 3
/// (`/files/confirm`). Step 2 (the PUT) does NOT go through here — it uses the
/// source's static `_storageDio`.
class _ScriptedApiClient extends ApiClient {
  /// Maps a request path to a function returning the response body for it.
  final Map<String, Map<String, dynamic>? Function()> bodies;

  /// Optional per-path errors to throw, to exercise propagation out of upload().
  final Map<String, Object> errors;

  final List<MapEntry<String, dynamic>> calls = [];

  _ScriptedApiClient({this.bodies = const {}, this.errors = const {}})
      : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add(MapEntry(path, data));

    final err = errors[path];
    if (err != null) throw err;

    final builder = bodies[path];
    if (builder == null) {
      throw StateError('No scripted POST configured for "$path"');
    }
    final body = builder();
    return Response<T>(
      data: body == null ? null : body as T,
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

File _makeTempFile(
  String name, {
  String contents = 'payload-bytes-1234567890',
}) {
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

  /// Builds a service backed by a real in-memory sync queue and a scripted
  /// ApiClient. Always online so the failure paths inside `upload()` run.
  Future<
      ({
        FileUploadService service,
        _ScriptedApiClient api,
        SyncQueueManager queue
      })> buildOnlineService({
    required Map<String, Map<String, dynamic>? Function()> bodies,
    Map<String, Object> errors = const {},
  }) async {
    final queue = isolatedSyncQueue(storage: FakeSecureStorage());
    await queue.init();
    final outboxDirectory =
        await Directory.systemTemp.createTemp('fus_cov2_outbox_');
    addTearDown(() async {
      if (outboxDirectory.existsSync()) {
        await outboxDirectory.delete(recursive: true);
      }
    });
    final api = _ScriptedApiClient(bodies: bodies, errors: errors);
    final service = FileUploadService(
      // Feature 27 FR-003: test admits the offline upload (V1 admits none).
      requireOfflineAdmission: (_) {},
      apiClient: api,
      isOnline: () => true,
      syncQueue: queue,
      currentTenantId: () => 'tenant-test',
      currentUserId: () => 'user-test',
      outbox: FileUploadOutbox(directory: () async => outboxDirectory),
    );
    return (service: service, api: api, queue: queue);
  }

  group('FileUploadService.upload — online failure propagation', () {
    test(
        'a step-1 DioException surfaces as FileUploadException out of upload() '
        'and remains queued despite the online preflight', () async {
      final ctx = await buildOnlineService(
        bodies: const {},
        errors: {
          '/files/upload-url': DioException(
            requestOptions: RequestOptions(path: '/files/upload-url'),
            message: 'gateway down',
            type: DioExceptionType.connectionError,
          ),
        },
      );
      final file = _makeTempFile('fus_cov2_step1_fail.bin');

      await expectLater(
        ctx.service.upload(file),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('Failed to get upload URL'),
          ),
        ),
      );
      // The connectivity snapshot was stale: automatic replay owns a durable
      // staged copy instead of requiring the user to recapture the attachment.
      expect(ctx.queue.pending, hasLength(1));
      expect(
        File(ctx.queue.pending.single.data['filePath'] as String).existsSync(),
        isTrue,
      );
    });

    test(
        'a missing uploadUrl in step 1 propagates a FileUploadException out of '
        'upload()', () async {
      final ctx = await buildOnlineService(
        bodies: {
          // Present-but-incomplete payload: path only, no uploadUrl → the R64
          // contract ({uploadUrl, path}) rejects it.
          '/files/upload-url': () => {'path': 'uploads/no-url.bin'},
        },
      );
      final file = _makeTempFile('fus_cov2_missing_url.bin');

      await expectLater(
        ctx.service.upload(file),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('missing uploadUrl or path'),
          ),
        ),
      );
    });

    test(
        'a step-2 transport failure (refused presigned PUT) surfaces as '
        'FileUploadException and confirm is never reached', () async {
      // Step 1 hands back a presigned URL pointing at a closed loopback port,
      // so putToStorage fails with a connectionError that the source wraps.
      final ctx = await buildOnlineService(
        bodies: {
          '/files/upload-url': () => {
                // R64 contract: {uploadUrl, path} — fileId no longer exists.
                'uploadUrl': 'http://127.0.0.1:1/refused',
                'path': 'uploads/file-step2-fail.bin',
              },
          '/files/confirm': () =>
              {'fileUrl': 'https://cdn.example.com/should-not-happen.bin'},
        },
      );
      final file = _makeTempFile('fus_cov2_step2_fail.bin');

      await expectLater(
        ctx.service.upload(file),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('Failed to upload file to storage'),
          ),
        ),
      );
      // Confirm (step 3) must not have run.
      expect(
        ctx.api.calls.map((c) => c.key),
        isNot(contains('/files/confirm')),
      );
      expect(ctx.queue.pending, hasLength(1));
      final data = ctx.queue.pending.single.data;
      // Feature 26 FR-012: the capability and server-chosen key stay in memory.
      expect(data.containsKey('uploadedPath'), isFalse);
      expect(data.containsKey('uploadUrl'), isFalse);
      expect(data.containsKey('uploadUrlExpiresAt'), isFalse);
      expect(data['uploadPutAcknowledged'], isFalse);
      expect(data['uploadSizeBytes'], greaterThan(0));
    });
  });
}
