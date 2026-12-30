import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_bar.dart';

void main() {
  Widget buildBar({
    int presentCount = 20,
    int absentCount = 5,
    bool isSaving = false,
    VoidCallback? onSave,
    bool useSafeArea = false,
  }) {
    return MaterialApp(
      home: Scaffold(
        body: AttendanceSaveBar(
          presentCount: presentCount,
          absentCount: absentCount,
          isSaving: isSaving,
          onSave: onSave ?? () {},
          useSafeArea: useSafeArea,
        ),
      ),
    );
  }

  group('AttendanceSaveBar', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(buildBar());
      expect(find.byType(AttendanceSaveBar), findsOneWidget);
    });

    testWidgets('displays present and absent count text', (tester) async {
      await tester.pumpWidget(buildBar(presentCount: 20, absentCount: 5));
      expect(find.text('20 Present · 5 Absent'), findsOneWidget);
    });

    testWidgets('shows Save Attendance button when not saving', (tester) async {
      await tester.pumpWidget(buildBar(isSaving: false));
      expect(find.text('Save Attendance'), findsOneWidget);
    });

    testWidgets('shows CircularProgressIndicator when saving', (tester) async {
      await tester.pumpWidget(buildBar(isSaving: true));
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(find.text('Save Attendance'), findsNothing);
    });

    testWidgets('button is disabled when isSaving is true', (tester) async {
      await tester.pumpWidget(buildBar(isSaving: true));
      final button = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(button.onPressed, isNull);
    });

    testWidgets('button is enabled when isSaving is false', (tester) async {
      await tester.pumpWidget(buildBar(isSaving: false));
      final button = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(button.onPressed, isNotNull);
    });

    testWidgets('tapping save button triggers onSave callback', (tester) async {
      var tapped = false;
      await tester.pumpWidget(buildBar(
        isSaving: false,
        onSave: () => tapped = true,
      ),);
      await tester.tap(find.byType(FilledButton));
      expect(tapped, isTrue);
    });

    testWidgets('onSave is not called when isSaving is true', (tester) async {
      var tapped = false;
      await tester.pumpWidget(buildBar(
        isSaving: true,
        onSave: () => tapped = true,
      ),);
      await tester.tap(find.byType(FilledButton), warnIfMissed: false);
      expect(tapped, isFalse);
    });

    testWidgets('renders with zero counts', (tester) async {
      await tester.pumpWidget(buildBar(presentCount: 0, absentCount: 0));
      expect(find.text('0 Present · 0 Absent'), findsOneWidget);
    });

    testWidgets('renders without SafeArea by default', (tester) async {
      await tester.pumpWidget(buildBar(useSafeArea: false));
      // SafeArea is not present when useSafeArea is false
      expect(find.byType(SafeArea), findsNothing);
    });

    testWidgets('renders with SafeArea when useSafeArea is true', (tester) async {
      await tester.pumpWidget(buildBar(useSafeArea: true));
      expect(find.byType(SafeArea), findsOneWidget);
    });

    testWidgets('contains a FilledButton', (tester) async {
      await tester.pumpWidget(buildBar());
      expect(find.byType(FilledButton), findsOneWidget);
    });
  });
}
