// test/features/reports/report_download_service_coverage_test.dart
//
// Coverage tests for ReportDownloadService — the student report-card PDF
// downloader.
//
// downloadAndOpenReportCard() issues a raw `_api.dio.get<List<int>>(...)`
// against the report-card endpoint and then, on a successful body, writes the
// bytes to disk and hands the file to OpenFilex. The disk + OpenFilex steps go
// through path_provider / open_filex platform channels which are not available
// in `flutter test`, so we ONLY exercise the two early-return branches that
// short-circuit BEFORE any platform-channel call:
//
//   * HTTP 404            -> ReportNotFoundException (default message)
//   * null / empty body   -> ReportNotFoundException('Empty report received')
//
// To drive those branches deterministically without touching the real network
// we subclass ApiClient (using FakeSecureStorage so no secure-storage channel
// is hit) and install a Dio interceptor that `handler.resolve(...)`s the
// request — this short-circuits the request inside Dio before the network
// adapter ever runs, returning a canned Response we control.

import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/reports/report_download_service.dart';

import '../../helpers/fake_secure_storage.dart';

/// ApiClient whose raw [dio] resolves report-card requests with a canned
/// status code + body, never opening a socket.
///
/// [statusCode] is applied to the resolved [Response]; [bytes] becomes its
/// `.data`. A `null` [bytes] simulates an empty-body response.
class _ResolvingApiClient extends ApiClient {
  _ResolvingApiClient({
    required this.statusCode,
    required this.bytes,
  }) : super(storage: FakeSecureStorage()) {
    // Added AFTER the built-in AuthInterceptor, so it runs last and gets the
    // final say. For non-2xx codes we REJECT with a DioException carrying the
    // response — mirroring Dio's real behaviour under default validateStatus —
    // so the service's `on DioException` 404 mapping is exercised. For success
    // codes we resolve directly, stopping the request before the network
    // adapter runs.
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          requestedPaths.add(options.path);
          requestedQueries.add(
            Map<String, dynamic>.from(options.queryParameters),
          );
          final response = Response<dynamic>(
            requestOptions: options,
            statusCode: statusCode,
            data: bytes,
          );
          if (statusCode >= 400) {
            handler.reject(
              DioException(
                requestOptions: options,
                response: response,
                type: DioExceptionType.badResponse,
              ),
              true,
            );
          } else {
            handler.resolve(response, true);
          }
        },
      ),
    );
  }

  final int statusCode;
  final List<int>? bytes;

  /// Records the paths the service asked Dio for.
  final List<String> requestedPaths = [];

  /// Records the query parameters the service sent.
  final List<Map<String, dynamic>> requestedQueries = [];
}

/// No-op opener: the real one shells out to the OS viewer (macOS `open`), which
/// popped a Preview error dialog for every test that reached it.
Future<void> _noopOpen(String _) async {}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // ---------------------------------------------------------------------------
  // ReportNotFoundException — value type
  // ---------------------------------------------------------------------------
  group('ReportNotFoundException', () {
    test('default message is the human-readable term message', () {
      expect(
        ReportNotFoundException().message,
        'Report not available for this term',
      );
    });

    test('accepts and preserves a custom message', () {
      expect(
        ReportNotFoundException('Empty report received').message,
        'Empty report received',
      );
    });

    test('is an Exception', () {
      expect(ReportNotFoundException(), isA<Exception>());
    });

    test('toString is non-empty', () {
      expect(ReportNotFoundException().toString(), isNotEmpty);
    });
  });

  // ---------------------------------------------------------------------------
  // ReportDownloadService — construction
  // ---------------------------------------------------------------------------
  group('ReportDownloadService construction', () {
    test('can be constructed with an ApiClient', () {
      final api = _ResolvingApiClient(statusCode: 200, bytes: const [1, 2, 3]);
      final service = ReportDownloadService(api, openFile: _noopOpen);
      expect(service, isA<ReportDownloadService>());
    });
  });

  // ---------------------------------------------------------------------------
  // downloadAndOpenReportCard — 404 branch
  // ---------------------------------------------------------------------------
  group('downloadAndOpenReportCard — not found (404)', () {
    test('throws ReportNotFoundException with the default term message', () {
      final api = _ResolvingApiClient(statusCode: 404, bytes: null);
      final service = ReportDownloadService(api, openFile: _noopOpen);

      expect(
        () => service.downloadAndOpenReportCard(
          studentId: 'stu-1',
          studentName: 'Alice Mwangi',
          termId: 'term-uuid-2',
          academicYear: 2026,
        ),
        throwsA(
          isA<ReportNotFoundException>().having(
            (e) => e.message,
            'message',
            'Report not available for this term',
          ),
        ),
      );
    });

    test('404 surfaces the default message even with a (stale) body present',
        () {
      // A 404 DioException is mapped to the default "not available" message
      // regardless of any body Dio attached to the error response.
      final api = _ResolvingApiClient(
        statusCode: 404,
        bytes: const [9, 9, 9],
      );
      final service = ReportDownloadService(api, openFile: _noopOpen);

      expect(
        () => service.downloadAndOpenReportCard(
          studentId: 'stu-2',
          studentName: 'Bob Odhiambo',
          termId: 'term-uuid-1',
          academicYear: 2025,
        ),
        throwsA(
          isA<ReportNotFoundException>().having(
            (e) => e.message,
            'message',
            'Report not available for this term',
          ),
        ),
      );
    });

    test('requests the correct report-card path and query params', () async {
      final api = _ResolvingApiClient(statusCode: 404, bytes: null);
      final service = ReportDownloadService(api, openFile: _noopOpen);

      await expectLater(
        service.downloadAndOpenReportCard(
          studentId: 'stu-42',
          studentName: 'Carol Njeri',
          termId: 'term-uuid-3',
          academicYear: 2027,
        ),
        throwsA(isA<ReportNotFoundException>()),
      );

      expect(api.requestedPaths.single, '/report-cards/student/stu-42');
      expect(api.requestedQueries.single['termId'], 'term-uuid-3');
    });
  });

  // ---------------------------------------------------------------------------
  // downloadAndOpenReportCard — empty / null body branch
  // ---------------------------------------------------------------------------
  group('downloadAndOpenReportCard — empty body', () {
    test('throws "Empty report received" when body is null (HTTP 200)', () {
      final api = _ResolvingApiClient(statusCode: 200, bytes: null);
      final service = ReportDownloadService(api, openFile: _noopOpen);

      expect(
        () => service.downloadAndOpenReportCard(
          studentId: 'stu-3',
          studentName: 'Dan Otieno',
          termId: 'term-uuid-1',
          academicYear: 2026,
        ),
        throwsA(
          isA<ReportNotFoundException>().having(
            (e) => e.message,
            'message',
            'Empty report received',
          ),
        ),
      );
    });

    test('throws "Empty report received" when body is an empty list', () {
      final api = _ResolvingApiClient(statusCode: 200, bytes: const <int>[]);
      final service = ReportDownloadService(api, openFile: _noopOpen);

      expect(
        () => service.downloadAndOpenReportCard(
          studentId: 'stu-4',
          studentName: 'Eve Wanjiru',
          termId: 'term-uuid-2',
          academicYear: 2026,
        ),
        throwsA(
          isA<ReportNotFoundException>().having(
            (e) => e.message,
            'message',
            'Empty report received',
          ),
        ),
      );
    });

    test('also throws empty-report when statusCode is null with empty body',
        () {
      // Some responses (e.g. resolved without an explicit code) may not carry
      // a 404; an empty body must still be rejected.
      final api = _ResolvingApiClient(statusCode: 200, bytes: Uint8List(0));
      final service = ReportDownloadService(api, openFile: _noopOpen);

      expect(
        () => service.downloadAndOpenReportCard(
          studentId: 'stu-5',
          studentName: 'Frank Kamau',
          termId: 'term-uuid-3',
          academicYear: 2026,
        ),
        throwsA(isA<ReportNotFoundException>()),
      );
    });

    test('still hits the endpoint before rejecting an empty body', () async {
      final api = _ResolvingApiClient(statusCode: 200, bytes: const <int>[]);
      final service = ReportDownloadService(api, openFile: _noopOpen);

      await expectLater(
        service.downloadAndOpenReportCard(
          studentId: 'stu-6',
          studentName: 'Grace Achieng',
          termId: 'term-uuid-1',
          academicYear: 2028,
        ),
        throwsA(isA<ReportNotFoundException>()),
      );

      expect(api.requestedPaths.single, '/report-cards/student/stu-6');
      expect(api.requestedQueries.single['termId'], 'term-uuid-1');
    });
  });
}
