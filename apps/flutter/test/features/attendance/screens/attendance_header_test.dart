import 'package:material_ui/material_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:cupertino_ui/cupertino_ui.dart'
    show GlobalCupertinoLocalizations;
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart' as date_symbol;
import 'package:intl/intl.dart' as intl;
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:brightpath/features/attendance/screens/attendance_header.dart';
import 'package:brightpath/features/attendance/screens/attendance_summary_chip.dart';

// Ensure intl locale data is loaded before any test runs.
void _initIntlLocales() {
  // Load date symbol data for the locales used by tests.
  date_symbol.initializeDateFormatting();
  intl.Intl.defaultLocale = 'en_US';
}

void main() {
  _initIntlLocales();
  Widget buildHeader({
    String className = 'Grade 5A',
    int presentCount = 28,
    int absentCount = 4,
    int unmarkedCount = 0,
    Locale locale = const Locale('en'),
    DateTime? date,
  }) {
    return MaterialApp(
      locale: locale,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: AttendanceHeader(
          className: className,
          presentCount: presentCount,
          absentCount: absentCount,
          unmarkedCount: unmarkedCount,
          date: date,
        ),
      ),
    );
  }

  group('AttendanceHeader', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(buildHeader());
      expect(find.byType(AttendanceHeader), findsOneWidget);
    });

    testWidgets('displays the class name', (tester) async {
      await tester.pumpWidget(buildHeader(className: 'Grade 5A'));
      expect(find.text('Grade 5A'), findsOneWidget);
    });

    testWidgets('renders the attendance date in the active French locale',
        (tester) async {
      await tester.pumpWidget(
        buildHeader(
          locale: const Locale('fr'),
          date: DateTime(2026, 8, 14),
        ),
      );
      await tester.pump();

      expect(find.text('14 août 2026'), findsOneWidget);
      expect(find.text('Aug 14, 2026'), findsNothing);
    });

    testWidgets('preserves the English medium-date rendering', (tester) async {
      await tester.pumpWidget(buildHeader(date: DateTime(2026, 8, 14)));
      await tester.pump();

      expect(find.text('Aug 14, 2026'), findsOneWidget);
    });

    testWidgets('renders an Arabic date inside the RTL attendance header',
        (tester) async {
      await tester.pumpWidget(
        buildHeader(
          locale: const Locale('ar'),
          date: DateTime(2026, 8, 14),
        ),
      );
      await tester.pump();

      final localizedDate = find.text('١٤ أغسطس ٢٠٢٦');
      expect(localizedDate, findsOneWidget);
      expect(
        Directionality.of(tester.element(localizedDate)),
        TextDirection.rtl,
      );
      expect(find.text('Aug 14, 2026'), findsNothing);
    });

    testWidgets('displays three AttendanceSummaryChips', (tester) async {
      await tester.pumpWidget(buildHeader());
      expect(find.byType(AttendanceSummaryChip), findsNWidgets(3));
    });

    testWidgets('shows Present chip with present count', (tester) async {
      await tester.pumpWidget(buildHeader(presentCount: 28, absentCount: 4));
      expect(find.text('Present 28'), findsOneWidget);
    });

    testWidgets('shows Absent chip with absent count', (tester) async {
      await tester.pumpWidget(buildHeader(presentCount: 28, absentCount: 4));
      expect(find.text('Absent 4'), findsOneWidget);
    });

    testWidgets(
        'never shows an All Present label, even with no absences (FR-012)',
        (tester) async {
      await tester.pumpWidget(
        buildHeader(presentCount: 32, absentCount: 0),
      );
      expect(find.textContaining('All Present'), findsNothing);
      expect(find.text('Present 32'), findsOneWidget);
    });

    testWidgets('shows the Present label and the unmarked count',
        (tester) async {
      await tester.pumpWidget(
        buildHeader(presentCount: 20, absentCount: 5, unmarkedCount: 3),
      );
      expect(find.text('Not marked 3'), findsOneWidget);
      expect(find.text('Present 20'), findsOneWidget);
      expect(find.text('All Present 20'), findsNothing);
    });

    testWidgets('absent chip is active when absentCount > 0', (tester) async {
      await tester.pumpWidget(buildHeader(absentCount: 3));
      final absentChip = tester.widget<AttendanceSummaryChip>(
        find.widgetWithText(
          AttendanceSummaryChip,
          'Absent 3',
        ),
      );
      expect(absentChip.isActive, isTrue);
    });

    testWidgets('absent chip is inactive when absentCount is 0',
        (tester) async {
      await tester.pumpWidget(buildHeader(absentCount: 0));
      final absentChip = tester.widget<AttendanceSummaryChip>(
        find.widgetWithText(
          AttendanceSummaryChip,
          'Absent 0',
        ),
      );
      expect(absentChip.isActive, isFalse);
    });

    testWidgets(
        'present chip is active when all are absent (0 absent == present chip active)',
        (tester) async {
      // Present chip isActive = (absentCount == 0 && unmarkedCount == 0)
      await tester.pumpWidget(
        buildHeader(presentCount: 30, absentCount: 0, unmarkedCount: 0),
      );
      final presentChip = tester.widget<AttendanceSummaryChip>(
        find.widgetWithText(
          AttendanceSummaryChip,
          'Present 30',
        ),
      );
      expect(presentChip.isActive, isTrue);
    });
  });

  // ---------------------------------------------------------------------------
  // AttendanceSearchBar
  // ---------------------------------------------------------------------------
  group('AttendanceSearchBar', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: AttendanceSearchBar(
                controller: TextEditingController(), onChanged: (_) {},),
          ),
        ),
      );
      expect(find.byType(AttendanceSearchBar), findsOneWidget);
    });

    testWidgets('contains a TextField', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: AttendanceSearchBar(
                controller: TextEditingController(), onChanged: (_) {},),
          ),
        ),
      );
      expect(find.byType(TextField), findsOneWidget);
    });

    testWidgets('shows search hint text', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: AttendanceSearchBar(
                controller: TextEditingController(), onChanged: (_) {},),
          ),
        ),
      );
      expect(find.text('Search students...'), findsOneWidget);
    });

    testWidgets('has a search icon prefix', (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: AttendanceSearchBar(
                controller: TextEditingController(), onChanged: (_) {},),
          ),
        ),
      );
      expect(find.byIcon(Icons.search), findsOneWidget);
    });

    testWidgets('calls onChanged when text is entered', (tester) async {
      String? captured;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: AttendanceSearchBar(
                controller: TextEditingController(),
                onChanged: (v) => captured = v,),
          ),
        ),
      );
      await tester.enterText(find.byType(TextField), 'Alice');
      expect(captured, 'Alice');
    });
  });
}
