import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_summary_chip.dart';

void main() {
  Widget buildChip({
    String label = 'Present',
    int count = 10,
    Color color = Colors.green,
    bool isActive = true,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: AttendanceSummaryChip(
          label: label,
          count: count,
          color: color,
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
        color: Colors.red,
        isActive: false,
      ),);
      expect(find.text('Absent 3'), findsOneWidget);
    });

    testWidgets('shows a Text widget with the composed string', (tester) async {
      await tester.pumpWidget(buildChip(label: 'Late', count: 7));
      final textFinder = find.text('Late 7');
      expect(textFinder, findsOneWidget);
    });

    testWidgets('active chip text style uses provided color', (tester) async {
      await tester.pumpWidget(buildChip(
        label: 'Present',
        count: 5,
        color: Colors.green,
        isActive: true,
      ),);
      final text = tester.widget<Text>(find.text('Present 5'));
      expect(text.style?.color, Colors.green);
    });

    testWidgets('inactive chip text style uses grey', (tester) async {
      await tester.pumpWidget(buildChip(
        label: 'Present',
        count: 0,
        color: Colors.green,
        isActive: false,
      ),);
      final text = tester.widget<Text>(find.text('Present 0'));
      expect(text.style?.color, Colors.grey);
    });

    testWidgets('chip is wrapped in a Container', (tester) async {
      await tester.pumpWidget(buildChip());
      expect(find.byType(Container), findsWidgets);
    });

    testWidgets('large count renders correctly', (tester) async {
      await tester.pumpWidget(buildChip(label: 'Total', count: 1234));
      expect(find.text('Total 1234'), findsOneWidget);
    });
  });
}
