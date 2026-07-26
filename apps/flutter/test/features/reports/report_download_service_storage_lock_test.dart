// test/features/reports/report_download_service_storage_lock_test.dart
//
// LOCKING TEST — report-card PDFs are sensitive PII (full transcript + student
// name). They MUST be written to the OS-sandboxed app-private documents
// directory, NEVER to Android external storage (readable via adb/USB/file
// managers and never wiped on logout).
//
// This test drives the full success path of downloadAndOpenReportCard with a
// real temp docs dir and a DISTINCT real temp external dir, then asserts the
// PDF landed under the documents dir and nothing was written to external
// storage. The `OpenFilex.open` step at the end of the method shells out via
// Process on the (desktop) test host, which is irrelevant to storage location
// and may be unavailable in CI — so we tolerate any error it raises AFTER the
// bytes have already been written to disk.

import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/reports/report_download_service.dart';

import '../../helpers/fake_secure_storage.dart';

/// Reports a private app-documents dir and a distinct external dir so we can
/// prove the report PDF is NOT written to external storage.
class _FakePathProvider extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _FakePathProvider(this.docsDir, this.externalDir);
  final String docsDir;
  final String externalDir;

  @override
  Future<String?> getApplicationDocumentsPath() async => docsDir;

  @override
  Future<String?> getExternalStoragePath() async => externalDir;
}

/// ApiClient whose raw [dio] resolves the report-card request with a canned
/// 200 + PDF bytes, never opening a socket.
class _ResolvingApiClient extends ApiClient {
  _ResolvingApiClient(List<int> bytes) : super(storage: FakeSecureStorage()) {
    dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) => handler.resolve(
          Response<dynamic>(
            requestOptions: options,
            statusCode: 200,
            data: bytes,
          ),
          true,
        ),
      ),
    );
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('report PDF is written under app-private docs, never external storage',
      () async {
    final docsDir = await Directory.systemTemp.createTemp('bp_docs_');
    final externalDir = await Directory.systemTemp.createTemp('bp_ext_');
    PathProviderPlatform.instance =
        _FakePathProvider(docsDir.path, externalDir.path);

    final service = ReportDownloadService(
      _ResolvingApiClient(const [0x25, 0x50, 0x44, 0x46]), // %PDF
    );

    // The OpenFilex.open step at the tail shells out via Process on the desktop
    // test host; the PII bytes are already on disk by then, so ignore its result.
    try {
      await service.downloadAndOpenReportCard(
        studentId: 'stu-1',
        studentName: 'Alice Mwangi',
        termId: 'term-uuid-1',
        academicYear: 2026,
      );
    } catch (_) {/* open step is irrelevant to where the file was written */}

    final docsPdfs = docsDir
        .listSync()
        .whereType<File>()
        .where((f) => f.path.endsWith('.pdf'))
        .toList();
    final extPdfs = externalDir
        .listSync()
        .whereType<File>()
        .where((f) => f.path.endsWith('.pdf'))
        .toList();

    expect(
      docsPdfs,
      hasLength(1),
      reason: 'PDF must be saved to the app-private documents dir',
    );
    expect(docsPdfs.single.path, startsWith(docsDir.path));
    expect(
      extPdfs,
      isEmpty,
      reason: 'PII report card must NEVER touch external storage',
    );

    await docsDir.delete(recursive: true);
    await externalDir.delete(recursive: true);
  });
}
