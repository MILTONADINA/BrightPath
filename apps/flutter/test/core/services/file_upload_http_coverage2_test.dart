// test/core/services/file_upload_http_coverage2_test.dart
//
// Second-pass coverage for FileUploadHttp, targeting the ONE method the first
// coverage suite (file_upload_http_coverage_test.dart) intentionally left
// untested: putToStorage().
//
// putToStorage() is the only part of the file the original suite skipped,
// because it transfers bytes through the *private static* `_storageDio`
// instance, which has no injection seam. We cannot replace its
// HttpClientAdapter from outside the class, so we drive the two branches that
// ARE reachable without a stubbable adapter:
//
//   1. `final fileLength = await file.length();` (line 66, before the try):
//      pointing at a non-existent file makes this throw a FileSystemException
//      *before* any socket work — the Dio call is never reached. This proves
//      the pre-flight length read runs and that its failure is NOT swallowed
//      by the `on DioException` handler.
//
//   2. The `on DioException catch` failure branch (lines 88-91): with a real
//      (but tiny) temp file and an unroutable loopback target — 127.0.0.1
//      port 1, which the OS refuses instantly on the loopback stack — the
//      `_storageDio.put` fails with a connectionError DioException that the
//      source must wrap into a FileUploadException. This is deterministic
//      (no DNS, no external network, no firewall prompt — just a refused
//      loopback connect) and exercises lines 66, 69-77 and 88-91.
//
// The `onSendProgress` callback body (the `if (onProgress != null && total >
// 0)` branch) and the no-exception success completion require bytes to
// actually reach a live server. With no stubbable adapter on the static Dio
// and no live endpoint, those lines stay genuinely unreachable from a
// deterministic unit test and are deliberately NOT asserted here.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/services/file_upload_http.dart';
import 'package:brightpath/core/services/file_upload_http_read.dart';
import 'package:brightpath/core/services/file_upload_models.dart';

import '../../helpers/fake_secure_storage.dart';

/// Minimal fake ApiClient — putToStorage never touches it (it uses the static
/// `_storageDio`), but FileUploadHttp still requires a non-null ApiClient.
class _StubApiClient extends ApiClient {
  _StubApiClient() : super(storage: FakeSecureStorage());
}

File _makeTempFile(String name, {String contents = 'payload-bytes'}) {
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

  group('FileUploadHttp.putToStorage', () {
    test(
        'reads file length first — a missing file throws before any Dio work '
        '(FileSystemException, not FileUploadException)', () async {
      final http = FileUploadHttp(_StubApiClient());
      final missing = File(
        '${Directory.systemTemp.path}${Platform.pathSeparator}'
        'fuh_cov2_does_not_exist_${DateTime.now().microsecondsSinceEpoch}.bin',
      );
      // Guard: ensure the path truly does not exist so `length()` is the thing
      // that throws (and not a stale temp file from a prior run).
      expect(missing.existsSync(), isFalse);

      // `await file.length()` (line 66) runs before the try/catch, so its
      // failure is a FileSystemException that the `on DioException` handler
      // does NOT convert into a FileUploadException.
      await expectLater(
        http.putToStorage(
          presignedUrl: 'http://127.0.0.1:1/never-reached',
          file: missing,
          mimeType: 'application/octet-stream',
        ),
        throwsA(isA<FileSystemException>()),
      );
    });

    test(
        'wraps a transport failure into FileUploadException '
        '(DioException catch branch)', () async {
      final http = FileUploadHttp(_StubApiClient());
      final file = _makeTempFile('fuh_cov2_refused.bin');

      // 127.0.0.1:1 is a closed loopback port — the OS refuses the connect
      // instantly (connectionError). No external network, no firewall prompt,
      // fully deterministic. This drives lines 66, 69-77 and the catch (88-91).
      await expectLater(
        http.putToStorage(
          presignedUrl: 'http://127.0.0.1:1/storage/put',
          file: file,
          mimeType: 'application/octet-stream',
        ),
        throwsA(
          isA<FileUploadException>().having(
            (e) => e.message,
            'message',
            contains('Failed to upload file to storage'),
          ),
        ),
      );
    });

    test(
        'transport failure surfaces as FileUploadException even when an '
        'onProgress callback is supplied (callback never fires on a refused '
        'connect)', () async {
      final http = FileUploadHttp(_StubApiClient());
      final file = _makeTempFile('fuh_cov2_refused_progress.bin');
      var progressEvents = 0;

      // Supplying onProgress exercises the non-null callback argument path of
      // putToStorage's signature. On a refused loopback connect no bytes are
      // ever sent, so the callback body does not run — we assert exactly that
      // (0 events) alongside the wrapped exception.
      await expectLater(
        http.putToStorage(
          presignedUrl: 'http://127.0.0.1:1/storage/put',
          file: file,
          mimeType: 'image/png',
          onProgress: (UploadProgress _) => progressEvents++,
        ),
        throwsA(isA<FileUploadException>()),
      );
      expect(progressEvents, 0);
    });
  });
}
