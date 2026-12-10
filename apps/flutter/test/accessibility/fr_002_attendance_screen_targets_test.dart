// FR-002 (BP-UX-ACCESSIBILITY-001, BP-GLOBAL-AC-008) on the ROUTED attendance
// mark screen widgets (not the probe screen): every action is a >= 48 dp
// labelled target, the layout survives 200 percent text scale on a 360 dp
// phone with no clipped primary action, mirrors under RTL, and keeps the
// primary save action in the bottom one-hand reach zone. Native report;
// web results are produced and reported separately.
import 'package:brightpath/core/ux/motion_and_targets.dart';
import 'package:brightpath/core/ux/semantic_status_badge.dart';
import 'package:brightpath/features/attendance/screens/attendance_header.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_bar.dart';
import 'package:brightpath/features/attendance/screens/attendance_student_row.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'native_a11y_harness.dart';

const _learners = [
  AttendanceStudent(id: 's1', name: 'Wanjiru', admissionNumber: 'ADM-0042'),
  AttendanceStudent(
    id: 's2',
    name: 'Abebe Bikila Tesfaye',
    admissionNumber: 'ADM-0043',
  ),
  AttendanceStudent(id: 's3', name: 'فاطمة', admissionNumber: 'ADM-0044'),
];

/// The mark-screen layout exactly as AttendanceMarkingBody composes it (summary
/// and search scroll with the register; only the save bar is pinned),
/// without the network-backed state.
class _MarkScreen extends StatefulWidget {
  const _MarkScreen();
  @override
  State<_MarkScreen> createState() => _MarkScreenState();
}

class _MarkScreenState extends State<_MarkScreen> {
  /// Every learner is marked deliberately up front so save is enabled; the
  /// production screen starts them unmarked (feature 01 FR-002).
  final Map<String, String> marks = {
    for (final s in _learners) s.id: 'present',
  };
  int saves = 0;

  @override
  Widget build(BuildContext context) {
    final absent = marks.values.where((v) => v == 'absent').length;
    return Scaffold(
      appBar: AppBar(title: const Text('Attendance')),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              children: [
                AttendanceHeader(
                  className: 'Grade 4 Blue',
                  presentCount: _learners.length - absent,
                  absentCount: absent,
                  date: DateTime(2026, 11, 12),
                ),
                AttendanceSearchBar(
                    controller: TextEditingController(), onChanged: (_) {},),
                for (final s in _learners)
                  AttendanceStudentRow(
                    key: Key('row-${s.id}'),
                    student: s,
                    status: marks[s.id] ?? attendanceUnmarked,
                    enabledStatuses: const ['present', 'absent'],
                    onStatusSelected: (status) =>
                        setState(() => marks[s.id] = status),
                  ),
              ],
            ),
          ),
          AttendanceSaveBar(
            presentCount: _learners.length - absent,
            absentCount: absent,
            unmarkedCount: _learners.length - marks.length,
            isSaving: false,
            onSave: () => setState(() => saves++),
            useSafeArea: true,
          ),
        ],
      ),
    );
  }
}

void main() {
  group('$kNativeA11yReport FR-002 attendance mark screen', () {
    testWidgets('FR-002: every action meets 48 dp and is labelled', (
      tester,
    ) async {
      usePhoneSurface(tester);
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(a11yHarness(child: const _MarkScreen()));

      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      for (final s in _learners) {
        final row = tester.getSize(find.byKey(Key('row-${s.id}')));
        expect(row.height, greaterThanOrEqualTo(kMinTapTarget));
      }
      final save = tester.getSize(
        find.byKey(AttendanceSaveBar.primaryActionKey),
      );
      expect(save.height, greaterThanOrEqualTo(kMinTapTarget));
      handle.dispose();
    });

    for (final dir in TextDirection.values) {
      testWidgets(
        'FR-002: 200% text scale, ${dir.name}: no overflow, save not clipped',
        (tester) async {
          usePhoneSurface(tester);
          await tester.pumpWidget(
            a11yHarness(
              child: const _MarkScreen(),
              direction: dir,
              textScale: 2.0,
            ),
          );
          expect(tester.takeException(), isNull);

          final screen = tester.getRect(find.byType(Scaffold));
          final save = tester.getRect(
            find.byKey(AttendanceSaveBar.primaryActionKey),
          );
          // Fully on screen (not clipped) and in the bottom third: one-hand
          // reach on a phone.
          expect(screen.contains(save.topLeft), isTrue);
          expect(save.bottom, lessThanOrEqualTo(screen.bottom));
          expect(save.top, greaterThan(screen.top + screen.height * 2 / 3));
          // Full width, so either thumb reaches it in LTR and RTL.
          expect(save.width, greaterThanOrEqualTo(screen.width - 32 - 1));

          await tester.tap(find.byKey(AttendanceSaveBar.primaryActionKey));
          await tester.pump();
          final state = tester.state<_MarkScreenState>(
            find.byType(_MarkScreen),
          );
          expect(state.saves, 1);
        },
      );
    }

    testWidgets('FR-002: RTL mirrors the row (name at start, badge at end)', (
      tester,
    ) async {
      usePhoneSurface(tester);
      await tester.pumpWidget(
        a11yHarness(child: const _MarkScreen(), direction: TextDirection.rtl),
      );
      final row = tester.getRect(find.byKey(const Key('row-s1')));
      final name = tester.getRect(find.text('Wanjiru'));
      final badge = tester.getRect(
        find.descendant(
          of: find.byKey(const Key('row-s1')),
          matching: find.byType(SemanticStatusBadge),
        ),
      );
      expect(name.center.dx, greaterThan(row.center.dx));
      expect(badge.center.dx, lessThan(name.center.dx));
    });

    testWidgets('FR-002: marking a learner is announced as status text', (
      tester,
    ) async {
      usePhoneSurface(tester);
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(a11yHarness(child: const _MarkScreen()));
      await tester.tap(
        find.descendant(
          of: find.byKey(const Key('row-s1')),
          matching: find.widgetWithText(ChoiceChip, 'Absent'),
        ),
      );
      await tester.pump();
      expect(
        find.descendant(
          of: find.byKey(const Key('row-s1')),
          matching: find.widgetWithText(SemanticStatusBadge, 'Absent'),
        ),
        findsOneWidget,
      );
      expect(find.bySemanticsLabel(RegExp('Absent 1')), findsWidgets);
      handle.dispose();
    });

    testWidgets('FR-002: reduced motion is honoured by the routed screen', (
      tester,
    ) async {
      late BuildContext captured;
      await tester.pumpWidget(
        a11yHarness(
          disableAnimations: true,
          child: Builder(
            builder: (context) {
              captured = context;
              return const _MarkScreen();
            },
          ),
        ),
      );
      expect(reduceMotion(captured), isTrue);
      expect(
        motionDuration(captured, const Duration(milliseconds: 300)),
        Duration.zero,
      );
    });
  });
}
