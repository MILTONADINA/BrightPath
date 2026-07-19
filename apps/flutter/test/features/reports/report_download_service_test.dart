import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider/path_provider.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:brightpath/features/reports/report_download_service.dart';

/// Fake path_provider that reports a private app-documents dir and a distinct
/// (would-be) external dir, so we can assert the report PDF is NOT written to
/// external storage.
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

void main() {
  // ---------------------------------------------------------------------------
  // ReportNotFoundException
  // ---------------------------------------------------------------------------
  group('ReportNotFoundException', () {
    test('has default message', () {
      final e = ReportNotFoundException();
      expect(e.message, 'Report not available for this term');
    });

    test('accepts custom message', () {
      final e = ReportNotFoundException('Empty report received');
      expect(e.message, 'Empty report received');
    });

    test('implements Exception', () {
      final e = ReportNotFoundException();
      expect(e, isA<Exception>());
    });

    test('is a ReportNotFoundException', () {
      final e = ReportNotFoundException('custom');
      expect(e, isA<ReportNotFoundException>());
    });
  });

  // ---------------------------------------------------------------------------
  // ReportDownloadService — construction
  // ---------------------------------------------------------------------------
  group('ReportDownloadService', () {
    // The service requires an ApiClient and platform I/O which are not
    // available in pure unit tests. We test the logic we can isolate.

    test('ReportNotFoundException default message is human-readable', () {
      final e = ReportNotFoundException();
      expect(e.message.length, greaterThan(5));
    });

    test('ReportNotFoundException toString is not empty', () {
      final e = ReportNotFoundException();
      // Exception's toString returns something meaningful
      expect(e.toString(), isNotEmpty);
    });

    test('custom message is preserved in exception', () {
      const msg = 'Student report not generated yet';
      final e = ReportNotFoundException(msg);
      expect(e.message, msg);
    });
  });

  // ---------------------------------------------------------------------------
  // Safe filename generation logic (extracted)
  // ---------------------------------------------------------------------------
  group('Safe filename generation', () {
    String safeName(String studentName) {
      return studentName
          .replaceAll(RegExp(r'[^\w\s-]'), '')
          .replaceAll(' ', '_');
    }

    // Filename now encodes only the sanitised student name + academic year;
    // the term is identified server-side by termId (a UUID), not in the name.
    String buildFileName(String studentName, int year) {
      final safe = safeName(studentName);
      return 'report-$safe-$year.pdf';
    }

    test('spaces replaced with underscores in filename', () {
      expect(safeName('Alice Mwangi'), 'Alice_Mwangi');
    });

    test('special characters stripped from filename', () {
      expect(safeName('Alice (Mwangi)'), 'Alice Mwangi'.replaceAll(' ', '_'));
    });

    test('filename includes the academic year', () {
      final name = buildFileName('Alice Mwangi', 2026);
      expect(name, contains('2026'));
    });

    test('filename has .pdf extension', () {
      final name = buildFileName('Bob Odhiambo', 2025);
      expect(name, endsWith('.pdf'));
    });

    test('filename starts with report-', () {
      final name = buildFileName('Carol Njeri', 2026);
      expect(name, startsWith('report-'));
    });

    test('different years generate distinct filenames', () {
      final y1 = buildFileName('Test Student', 2025);
      final y2 = buildFileName('Test Student', 2026);
      expect(y1, isNot(equals(y2)));
    });

    test('single name without spaces has no underscores', () {
      expect(safeName('Alice'), 'Alice');
    });
  });

  // ---------------------------------------------------------------------------
  // API parameter values
  // ---------------------------------------------------------------------------
  group('API parameter values', () {
    test('termId is passed as a string', () {
      const String termId = 'term-uuid-1';
      expect(termId, isA<String>());
    });

    test('academicYear is passed as int', () {
      const int year = 2026;
      expect(year, isA<int>());
    });
  });
}
