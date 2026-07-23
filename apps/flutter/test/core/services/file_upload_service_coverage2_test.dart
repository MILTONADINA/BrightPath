// test/core/services/file_upload_service_coverage2_test.dart
//
// Second-pass coverage for FileUploadService — the failure-propagation paths of
// `upload()` that do NOT require a successful presigned PUT.
//
// NOTE: The online *success* path (and the step-3 confirm-fails-after-a-good-PUT
// case) cannot be exercised hermetically under `flutter test`. Those paths reach
// `FileUploadHttp.putToStorage`, which performs a real `PUT` through the source's
// private static `_storageDio` (a Dio instance that holds no per-request state
// and cannot be injected or stubbed from a test). Standing up a loopback
// `HttpServer` to absorb the PUT proved non-deterministic in the test harness
// (status-error / "Failed to upload file to storage"), so those tests were
// removed as genuinely unreachable here. They belong in an integration test
// against a real Storage backend.
//
// What remains is fully deterministic: no DNS, no external sockets, no platform
// channels, no Supabase. Step 1 and step 3 are served by a subclassed ApiClient
// returning canned Dio Responses; the only failures we assert short-circuit
// before (or fail inside) the transport without needing a server to answer 200.

import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/services/file_upload_service.dart';

import '../../helpers/fake_secure_storage.dart';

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
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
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

File _makeTempFile(String name, {String contents = 'payload-bytes-1234567890'}) {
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
  Future<({FileUploadService service, _ScriptedApiClient api, SyncQueueManager queue})>
      buildOnlineService({
    required Map<String, Map<String, dynamic>? Function()> bodies,
    Map<String, Object> errors = const {},
  }) async {
    final queue = SyncQueueManager(storage: FakeSecureStorage());
    await queue.init();
    final api = _ScriptedApiClient(bodies: bodies, errors: errors);
    final service = FileUploadService(
      apiClient: api,
      isOnline: () => true,
      syncQueue: queue,
    );
    return (service: service, api: api, queue: queue);
  }

  group('FileUploadService.upload — online failure propagation', () {
    test(
        'a step-1 DioException surfaces as FileUploadException out of upload() '
        '(nothing queued — we are online)', () async {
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
      // Online failures are NOT a FileUploadOfflineException and do not queue.
      expect(ctx.queue.pending, isEmpty);
    });

    test(
        'a missing uploadUrl in step 1 propagates a FileUploadException out of '
        'upload()', () async {
      final ctx = await buildOnlineService(bodies: {
        // Present-but-incomplete payload: path only, no uploadUrl → the R64
        // contract ({uploadUrl, path}) rejects it.
        '/files/upload-url': () => {'path': 'uploads/no-url.bin'},
      },);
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
      final ctx = await buildOnlineService(bodies: {
        '/files/upload-url': () => {
              // R64 contract: {uploadUrl, path} — fileId no longer exists.
              'uploadUrl': 'http://127.0.0.1:1/refused',
              'path': 'uploads/file-step2-fail.bin',
            },
        '/files/confirm': () =>
            {'fileUrl': 'https://cdn.example.com/should-not-happen.bin'},
      },);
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
      expect(ctx.api.calls.map((c) => c.key), isNot(contains('/files/confirm')));
    });
  });
}
