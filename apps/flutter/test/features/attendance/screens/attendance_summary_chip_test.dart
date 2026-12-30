import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/ux/semantic_status_badge.dart';
import 'package:brightpath/core/ux/semantic_status_tokens.dart';
import 'package:brightpath/features/attendance/screens/attendance_summary_chip.dart';

void main() {
  Widget buildChip({
    String label = 'Present',
    int count = 10,
    SemanticStatus status = SemanticStatus.success,
    bool isActive = true,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: AttendanceSummaryChip(
          label: label,
          count: count,
          status: status,
          isActive: isActive,
        ),
      ),
    );
  }

  group('AttendanceSummaryChip', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(buildChip());
      expect(find.byType(AttendanceSummaryChip), findsOneWidget);
    });

    testWidgets('displays label and count together', (tester) async {
      await tester.pumpWidget(buildChip(label: 'Present', count: 25));
      expect(find.text('Present 25'), findsOneWidget);
    });

    testWidgets('displays zero count', (tester) async {
      await tester.pumpWidget(buildChip(label: 'Absent', count: 0, isActive: false));
      expect(find.text('Absent 0'), findsOneWidget);
    });

    testWidgets('displays absent label when isActive false', (tester) async {
      await tester.pumpWidget(buildChip(
        label: 'Absent',
        count: 3,
        status: SemanticStatus.error,
        isActive: false,
      ),);
      expect(find.text('Absent 3'), findsOneWidget);
    });

    testWidgets('shows a Text widget with the composed string', (tester) async {
      await tester.pumpWidget(buildChip(label: 'Late', count: 7));
      final textFinder = find.text('Late 7');
      expect(textFinder, findsOneWidget);
    });

    testWidgets('an active chip shows its semantic status', (tester) async {
      await tester.pumpWidget(
        buildChip(
          label: 'Present',
          count: 5,
          status: SemanticStatus.success,
          isActive: true,
        ),
      );
      expect(find.text('Present 5'), findsOneWidget);
      final badge = tester.widget<SemanticStatusBadge>(
        find.byType(SemanticStatusBadge),
      );
      expect(badge.status, SemanticStatus.success);
    });

    testWidgets('an inactive chip is shown as neutral', (tester) async {
      await tester.pumpWidget(
        buildChip(
          label: 'Present',
          count: 0,
          status: SemanticStatus.success,
          isActive: false,
        ),
      );
      expect(find.text('Present 0'), findsOneWidget);
      final badge = tester.widget<SemanticStatusBadge>(
        find.byType(SemanticStatusBadge),
      );
      expect(badge.status, SemanticStatus.neutral);
    });

    testWidgets('chip renders as a semantic status badge', (tester) async {
      await tester.pumpWidget(buildChip());
      expect(find.byType(SemanticStatusBadge), findsOneWidget);
    });

    testWidgets('large count renders correctly', (tester) async {
      await tester.pumpWidget(buildChip(label: 'Total', count: 1234));
      expect(find.text('Total 1234'), findsOneWidget);
    });
  });
}
