import 'dart:io';
import 'package:dio/dio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:open_filex/open_filex.dart';
import '../../core/api/api_client.dart';

class ReportNotFoundException implements Exception {
  final String message;
  ReportNotFoundException([this.message = 'Report not available for this term']);
}

/// Hands a finished file to the OS viewer.
///
/// Injectable because the real implementation SPAWNS AN OS PROCESS: on desktop
/// `open_filex` shells out (macOS `open`), so a unit test that reached this line
/// launched Preview with the 4-byte `%PDF` fixture the test had just written —
/// a real error dialog on the developer's screen, once per test, on every run.
/// A try/catch around the call cannot prevent it; the process is already gone.
typedef ReportFileOpener = Future<void> Function(String path);

Future<void> _openWithOs(String path) => OpenFilex.open(path);

class ReportDownloadService {
  final ApiClient _api;
  final ReportFileOpener _open;

  /// [openFile] defaults to the real OS opener; tests pass a no-op so no
  /// viewer process is spawned.
  ReportDownloadService(this._api, {ReportFileOpener openFile = _openWithOs})
      : _open = openFile;

  /// Downloads a student report card PDF and opens it.
  /// Returns the file path on success.
  ///
  /// Hits the real backend endpoint GET /report-cards/student/:studentId
  /// (ReportCardsController), which streams the PDF and takes a `termId`
  /// (the term's UUID) query param. A missing student/term yields HTTP 404,
  /// which Dio raises as a DioException — mapped to [ReportNotFoundException].
  Future<String> downloadAndOpenReportCard({
    required String studentId,
    required String studentName,
    required String termId,
    required int academicYear,
  }) async {
    final Response<List<int>> response;
    try {
      response = await _api.dio.get<List<int>>(
        '/report-cards/student/$studentId',
        queryParameters: {'termId': termId},
        options: Options(responseType: ResponseType.bytes),
      );
    } on DioException catch (e) {
      if (e.response?.statusCode == 404) {
        throw ReportNotFoundException();
      }
      rethrow;
    }

    final bytes = response.data;
    if (bytes == null || bytes.isEmpty) {
      throw ReportNotFoundException('Empty report received');
    }

    // A report card is sensitive PII (full transcript + student name). Always
    // write to the OS-sandboxed app-private documents directory — NEVER external
    // storage (readable via adb/USB/file managers and never wiped on logout).
    final dir = await getApplicationDocumentsDirectory();

    // Best-effort cleanup: purge previously downloaded report PDFs so PII does
    // not accumulate on disk across sessions.
    await _purgeOldReports(dir);

    final safeName = studentName.replaceAll(RegExp(r'[^\w\s-]'), '').replaceAll(' ', '_');
    final fileName = 'report-$safeName-$academicYear.pdf';
    final file = File('${dir.path}/$fileName');
    await file.writeAsBytes(bytes);

    // Open the PDF (injected — see ReportFileOpener).
    await _open(file.path);

    return file.path;
  }

  Future<void> _purgeOldReports(Directory dir) async {
    try {
      await for (final entity in dir.list()) {
        final name = entity.path.split(Platform.pathSeparator).last;
        if (entity is File && name.startsWith('report-') && name.endsWith('.pdf')) {
          await entity.delete();
        }
      }
    } catch (_) {
      // Best-effort only — never block the download on cleanup failure.
    }
  }
}
