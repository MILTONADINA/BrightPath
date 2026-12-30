import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_master_detail_view.dart';
import 'package:brightpath/features/attendance/screens/attendance_class_card.dart';
import 'package:brightpath/features/attendance/screens/attendance_detail_panels.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/api/api_client.dart';

import '../../../helpers/fake_secure_storage.dart';

List<AttendanceClassItem> _makeClasses() => [
      const AttendanceClassItem(
        id: 'c1',
        name: 'Grade 5A',
        subject: 'Mathematics',
        students: 30,
        time: '08:00',
        marked: false,
      ),
      const AttendanceClassItem(
        id: 'c2',
        name: 'Grade 6B',
        subject: 'English',
        students: 28,
        time: '10:00',
        marked: true,
      ),
    ];

Widget _buildView({
  List<AttendanceClassItem>? classes,
  AttendanceClassItem? selectedClass,
  ValueChanged<AttendanceClassItem>? onClassSelected,
  bool extended = false,
}) {
  final fakeStorage = FakeSecureStorage();
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp(
      home: AttendanceMasterDetailView(
        classes: classes ?? _makeClasses(),
        selectedClass: selectedClass,
        onClassSelected: onClassSelected ?? (_) {},
        extended: extended,
      ),
    ),
  );
}

void main() {
  group('AttendanceMasterDetailView', () {
    testWidgets('renders without exception', (tester) async {
      await tester.pumpWidget(_buildView());
      expect(find.byType(AttendanceMasterDetailView), findsOneWidget);
    });

    testWidgets('shows AppBar with Attendance title', (tester) async {
      await tester.pumpWidget(_buildView());
      expect(find.text('Attendance'), findsOneWidget);
    });

    testWidgets('shows all class cards', (tester) async {
      await tester.pumpWidget(_buildView());
      expect(find.byType(AttendanceClassCard), findsNWidgets(2));
    });

    testWidgets('shows empty detail when no class selected', (tester) async {
      await tester.pumpWidget(_buildView(selectedClass: null));
      expect(find.byType(AttendanceEmptyDetail), findsOneWidget);
    });

    testWidgets('shows already-marked panel for marked selected class',
        (tester) async {
      const marked = AttendanceClassItem(
        id: 'c2',
        name: 'Grade 6B',
        subject: 'English',
        students: 28,
        time: '10:00',
        marked: true,
      );
      await tester.pumpWidget(_buildView(selectedClass: marked));
      expect(find.byType(AttendanceAlreadyMarkedPanel), findsOneWidget);
      expect(find.text('Grade 6B'), findsWidgets);
    });

    testWidgets('uses width 280 when extended is false', (tester) async {
      await tester.pumpWidget(_buildView(extended: false));
      final sizedBox = tester.widget<SizedBox>(
        find.descendant(
          of: find.byType(AttendanceMasterDetailView),
          matching: find.byType(SizedBox),
        ).first,
      );
      expect(sizedBox.width, 280);
    });

    testWidgets('uses width 320 when extended is true', (tester) async {
      await tester.pumpWidget(_buildView(extended: true));
      final sizedBox = tester.widget<SizedBox>(
        find.descendant(
          of: find.byType(AttendanceMasterDetailView),
          matching: find.byType(SizedBox),
        ).first,
      );
      expect(sizedBox.width, 320);
    });

    testWidgets('shows vertical divider between master and detail panes',
        (tester) async {
      await tester.pumpWidget(_buildView());
      expect(find.byType(VerticalDivider), findsOneWidget);
    });

    testWidgets('shows date header with today text', (tester) async {
      await tester.pumpWidget(_buildView());
      expect(find.textContaining('Today —'), findsOneWidget);
    });

    testWidgets('calls onClassSelected when unmarked card tapped', (tester) async {
      AttendanceClassItem? selected;
      await tester.pumpWidget(
        _buildView(onClassSelected: (cls) => selected = cls),
      );
      // Tap the first card (Grade 5A, unmarked)
      await tester.tap(find.text('Grade 5A'));
      await tester.pump();
      expect(selected, isNotNull);
      expect(selected!.name, 'Grade 5A');
    });
  });
}
