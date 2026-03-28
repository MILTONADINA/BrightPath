import 'dart:io';
import 'package:dio/dio.dart';
import 'package:path_provider/path_provider.dart';
import 'package:open_filex/open_filex.dart';
import '../../core/api/api_client.dart';

class ReportNotFoundException implements Exception {
  final String message;
  ReportNotFoundException([this.message = 'Report not available for this term']);
}

class ReportDownloadService {
  final ApiClient _api;

  ReportDownloadService(this._api);

  /// Downloads a student report card PDF and opens it.
  /// Returns the file path on success.
  Future<String> downloadAndOpenReportCard({
    required String studentId,
    required String studentName,
    required int term,
    required int academicYear,
  }) async {
    final response = await _api.dio.get<List<int>>(
      '/reports/students/$studentId/report-card',
      queryParameters: {'term': term, 'academicYear': academicYear},
      options: Options(responseType: ResponseType.bytes),
    );

    if (response.statusCode == 404) {
      throw ReportNotFoundException();
    }

    final bytes = response.data;
    if (bytes == null || bytes.isEmpty) {
      throw ReportNotFoundException('Empty report received');
    }

    // Save to downloads directory
    final dir = Platform.isAndroid
        ? await getExternalStorageDirectory() ?? await getApplicationDocumentsDirectory()
        : await getApplicationDocumentsDirectory();

    final safeName = studentName.replaceAll(RegExp(r'[^\w\s-]'), '').replaceAll(' ', '_');
    final fileName = 'report-${safeName}-term$term-$academicYear.pdf';
    final file = File('${dir.path}/$fileName');
    await file.writeAsBytes(bytes);

    // Open the PDF
    await OpenFilex.open(file.path);

    return file.path;
  }
}
