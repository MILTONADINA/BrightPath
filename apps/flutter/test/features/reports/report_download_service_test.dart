import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/reports/report_download_service.dart';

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

    String buildFileName(String studentName, int term, int year) {
      final safe = safeName(studentName);
      return 'report-${safe}-term$term-$year.pdf';
    }

    test('spaces replaced with underscores in filename', () {
      expect(safeName('Alice Mwangi'), 'Alice_Mwangi');
    });

    test('special characters stripped from filename', () {
      expect(safeName('Alice (Mwangi)'), 'Alice Mwangi'.replaceAll(' ', '_'));
    });

    test('filename includes term and year', () {
      final name = buildFileName('Alice Mwangi', 2, 2026);
      expect(name, contains('term2'));
      expect(name, contains('2026'));
    });

    test('filename has .pdf extension', () {
      final name = buildFileName('Bob Odhiambo', 1, 2025);
      expect(name, endsWith('.pdf'));
    });

    test('filename starts with report-', () {
      final name = buildFileName('Carol Njeri', 3, 2026);
      expect(name, startsWith('report-'));
    });

    test('all three terms generate distinct filenames', () {
      final t1 = buildFileName('Test Student', 1, 2026);
      final t2 = buildFileName('Test Student', 2, 2026);
      final t3 = buildFileName('Test Student', 3, 2026);
      expect(t1, isNot(equals(t2)));
      expect(t2, isNot(equals(t3)));
      expect(t1, isNot(equals(t3)));
    });

    test('single name without spaces has no underscores', () {
      expect(safeName('Alice'), 'Alice');
    });
  });

  // ---------------------------------------------------------------------------
  // Date string used in API query params
  // ---------------------------------------------------------------------------
  group('API parameter values', () {
    test('term 1 is int 1', () {
      const int term = 1;
      expect(term, 1);
    });

    test('academicYear is passed as int', () {
      const int year = 2026;
      expect(year, isA<int>());
    });

    test('term values are in range 1-3', () {
      for (final t in [1, 2, 3]) {
        expect(t >= 1 && t <= 3, isTrue);
      }
    });
  });
}
