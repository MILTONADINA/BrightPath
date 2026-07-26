// test/features/reports/report_download_service_coverage2_test.dart
//
// SECOND-PASS coverage for ReportDownloadService.
//
// The first-pass suites (report_download_service_test.dart and
// report_download_service_coverage_test.dart) already cover:
//   * ReportNotFoundException value-type behaviour (default/custom message,
//     Exception, toString)
//   * construction
//   * downloadAndOpenReportCard's two early-return branches:
//       - HTTP 404            -> ReportNotFoundException (default term message)
//       - null / empty body   -> ReportNotFoundException('Empty report received')
//
// What was STILL uncovered is the *success path* that runs AFTER the empty-body
// guard, i.e. source lines ~41-53:
//
//     final dir = Platform.isAndroid
//         ? await getExternalStorageDirectory() ?? await getApplicationDocumentsDirectory()
//         : await getApplicationDocumentsDirectory();        // <- ternary
//     final safeName = studentName.replaceAll(...).replaceAll(' ', '_');  // runtime
//     final fileName = 'report-$safeName-term$term-$academicYear.pdf';
//     final file = File('${dir.path}/$fileName');
//     await file.writeAsBytes(bytes);                        // <- disk write
//     await OpenFilex.open(file.path);                       // <- native open
//     return file.path;
//
// `Platform.isAndroid` is FALSE under `flutter test` on the host, so the ternary
// takes the `: await getApplicationDocumentsDirectory()` branch. We exercise
// that branch — plus the runtime safeName/fileName construction and the
// File(...).writeAsBytes(...) call — DETERMINISTICALLY by overriding
// `PathProviderPlatform.instance` with an in-memory fake (no method channel).
//
// We deliberately point the documents directory at a parent folder that does
// NOT exist, so `writeAsBytes` raises a FileSystemException at the write step.
// That makes the success-region lines execute while stopping cleanly BEFORE
// `OpenFilex.open(...)` — which, on a desktop host, would spawn a real OS
// process (`cmd /c start`, `xdg-open`, `open`) and is therefore non-
// deterministic with no DI seam to intercept. The native-open call (line 51)
// and the final `return file.path` (line 53) are the only lines we cannot reach
// without invoking that real process; they are a genuine native boundary.
//
// We also cover the MissingPlatformDirectoryException path (documents path
// resolves to null), which is the ternary's else branch failing fast before any
// filename work.
//
// Determinism: the fake PathProviderPlatform returns canned strings; the Dio
// request is short-circuited with handler.resolve(); no socket, no real secure
// storage, no real path_provider channel. The only filesystem touch is a write
// into a guaranteed-missing directory (which throws, writing nothing).

import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider/path_provider.dart'
    show MissingPlatformDirectoryException;
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/reports/report_download_service.dart';

import '../../helpers/fake_secure_storage.dart';

/// ApiClient whose raw [dio] resolves report-card requests with a canned
/// 200 + non-empty byte body, never opening a socket. This lets the service
/// fall THROUGH the 404 and empty-body guards into the disk-write region.
class _ResolvingApiClient extends ApiClient {
  _ResolvingApiClient({required this.bytes})
      : super(storage: FakeSecureStorage()) {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          requestedPaths.add(options.path);
          requestedQueries.add(
            Map<String, dynamic>.from(options.queryParameters),
          );
          handler.resolve(
            Response<dynamic>(
              requestOptions: options,
              statusCode: 200,
              data: bytes,
            ),
            true,
          );
        },
      ),
    );
  }

  final List<int> bytes;
  final List<String> requestedPaths = [];
  final List<Map<String, dynamic>> requestedQueries = [];
}

/// In-memory [PathProviderPlatform] that returns canned paths instead of going
/// through the method channel. [docsPath] backs getApplicationDocumentsPath();
/// a `null` value triggers MissingPlatformDirectoryException in the wrapper.
class _FakePathProviderPlatform extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _FakePathProviderPlatform(this.docsPath, this.externalPath);

  final String? docsPath;
  final String? externalPath;

  @override
  Future<String?> getApplicationDocumentsPath() async => docsPath;

  @override
  Future<String?> getExternalStoragePath() async => externalPath;

  @override
  Future<String?> getTemporaryPath() async => docsPath;

  @override
  Future<String?> getApplicationSupportPath() async => docsPath;
}

/// No-op opener: the real one shells out to the OS viewer (macOS `open`), which
/// popped a Preview error dialog for every test that reached it.
Future<void> _noopOpen(String _) async {}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // Preserve and restore the real platform implementation around each test so
  // we never leak the fake into other suites.
  late PathProviderPlatform originalPlatform;

  setUp(() {
    originalPlatform = PathProviderPlatform.instance;
  });

  tearDown(() {
    PathProviderPlatform.instance = originalPlatform;
  });

  // A directory path that is guaranteed not to exist on disk, so that
  // writeAsBytes (non-recursive by default) throws instead of persisting.
  String missingDir() {
    final base = Directory.systemTemp.path;
    return '$base/brightpath_report_dl_missing_'
        '${DateTime.now().microsecondsSinceEpoch}'
        '/nope_does_not_exist';
  }

  group('downloadAndOpenReportCard — success path reaches the disk write', () {
    test(
        'non-Android host resolves the documents dir, builds the filename, and '
        'attempts the write (fails on a missing dir, before native open)',
        () async {
      PathProviderPlatform.instance =
          _FakePathProviderPlatform(missingDir(), null);

      final api = _ResolvingApiClient(bytes: const [37, 80, 68, 70]); // %PDF
      final service = ReportDownloadService(api, openFile: _noopOpen);

      // Past the 404 + empty-body guards, into the dir/filename/write region.
      // The missing parent directory makes writeAsBytes throw a
      // FileSystemException — NOT a ReportNotFoundException — which proves we
      // executed the success-path branch rather than an early return.
      await expectLater(
        service.downloadAndOpenReportCard(
          studentId: 'stu-success-1',
          studentName: 'Alice Mwangi',
          termId: 'term-uuid-2',
          academicYear: 2026,
        ),
        throwsA(
          allOf(
            isA<FileSystemException>(),
            isNot(isA<ReportNotFoundException>()),
          ),
        ),
      );

      // The endpoint was still queried with the right path + params.
      expect(api.requestedPaths.single,
          '/report-cards/student/stu-success-1',);
      expect(api.requestedQueries.single['termId'], 'term-uuid-2');
    });

    test(
        'runtime safeName strips special chars and replaces spaces in the '
        'attempted file path', () async {
      // Capture the directory the service tries to write into so we can assert
      // on the generated filename. Point at a real temp ROOT but a missing
      // child so the write still throws after the File path is constructed.
      final root = Directory.systemTemp.createTempSync('bp_report_dl_');
      addTearDown(() {
        if (root.existsSync()) {
          root.deleteSync(recursive: true);
        }
      });
      final missingChild = '${root.path}/missing_subdir';
      PathProviderPlatform.instance =
          _FakePathProviderPlatform(missingChild, null);

      final api = _ResolvingApiClient(bytes: const [1, 2, 3, 4, 5]);
      final service = ReportDownloadService(api, openFile: _noopOpen);

      FileSystemException? caught;
      try {
        await service.downloadAndOpenReportCard(
          studentId: 'stu-success-2',
          // Special chars + spaces exercise BOTH replaceAll calls at runtime.
          studentName: 'Bob (O\'Brien) Odhiambo!',
          termId: 'term-uuid-1',
          academicYear: 2025,
        );
      } on FileSystemException catch (e) {
        caught = e;
      }

      expect(caught, isNotNull,
          reason: 'write into a missing dir should throw FileSystemException',);

      // The path the service tried to write reflects the sanitised filename:
      //   - parentheses / apostrophe / bang stripped
      //   - spaces -> underscores
      //   - report-<safe>-<year>.pdf shape
      final attemptedPath = caught!.path ?? '';
      expect(attemptedPath, contains('report-'));
      expect(attemptedPath, contains('2025'));
      expect(attemptedPath, endsWith('.pdf'));
      // No raw special characters survived into the filename segment.
      final fileSegment = attemptedPath.split('/').last.split('\\').last;
      expect(fileSegment, isNot(contains('(')));
      expect(fileSegment, isNot(contains(')')));
      expect(fileSegment, isNot(contains('\'')));
      expect(fileSegment, isNot(contains('!')));
      expect(fileSegment, isNot(contains(' ')));
    });

    test('a single-word name produces no underscores in the attempted path',
        () async {
      final root = Directory.systemTemp.createTempSync('bp_report_dl_single_');
      addTearDown(() {
        if (root.existsSync()) {
          root.deleteSync(recursive: true);
        }
      });
      PathProviderPlatform.instance =
          _FakePathProviderPlatform('${root.path}/missing', null);

      final api = _ResolvingApiClient(bytes: const [9]);
      final service = ReportDownloadService(api, openFile: _noopOpen);

      FileSystemException? caught;
      try {
        await service.downloadAndOpenReportCard(
          studentId: 'stu-success-3',
          studentName: 'Alice',
          termId: 'term-uuid-3',
          academicYear: 2027,
        );
      } on FileSystemException catch (e) {
        caught = e;
      }

      expect(caught, isNotNull);
      final fileSegment = (caught!.path ?? '').split('/').last.split('\\').last;
      expect(fileSegment, 'report-Alice-2027.pdf');
    });
  });

  group('downloadAndOpenReportCard — documents dir unavailable', () {
    test(
        'throws MissingPlatformDirectoryException when documents path is null '
        '(non-Android ternary branch resolves to no directory)', () async {
      PathProviderPlatform.instance = _FakePathProviderPlatform(null, null);

      final api = _ResolvingApiClient(bytes: const [10, 20, 30]);
      final service = ReportDownloadService(api, openFile: _noopOpen);

      // The empty-body guard passed (non-empty bytes); the failure now comes
      // from getApplicationDocumentsDirectory(), proving we are past the guard
      // and inside the success-path ternary, not in an early return.
      await expectLater(
        service.downloadAndOpenReportCard(
          studentId: 'stu-nodir',
          studentName: 'Carol Njeri',
          termId: 'term-uuid-1',
          academicYear: 2028,
        ),
        throwsA(
          allOf(
            isA<MissingPlatformDirectoryException>(),
            isNot(isA<ReportNotFoundException>()),
          ),
        ),
      );

      expect(
          api.requestedPaths.single, '/report-cards/student/stu-nodir',);
    });
  });
}
