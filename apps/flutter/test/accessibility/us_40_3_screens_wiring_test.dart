// US-40.3 (BP-UX-LOCALE-RENDERING-001, BP-UX-PLAIN-CONTENT-001) plus FR-012
// and FR-018, exercised through the ROUTED teacher-facing widgets that now
// use the Feature 40 primitives (attendance, timetable, messaging):
//   - a single-part learner/staff name renders whole and is the accessible
//     name; an Arabic name renders in RTL with a Latin identifier isolated;
//   - avatar initials never split an Ethiopic grapheme;
//   - attendance and class status are icon-plus-text badges from theme
//     tokens (no raw palette colour), unknown wire values are not guessed;
//   - non-English locales stay gated off (no reviewed fonts are bundled).
// Guardian and student grade-view surfaces are out of scope (LB-08).
import 'package:brightpath/core/ux/bidi_identifier.dart';
import 'package:brightpath/core/ux/person_initials.dart';
import 'package:brightpath/core/ux/semantic_status_badge.dart';
import 'package:brightpath/core/ux/semantic_status_tokens.dart';
import 'package:brightpath/features/attendance/screens/attendance_class_card.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_status_display.dart';
import 'package:brightpath/features/attendance/screens/attendance_student_row.dart';
import 'package:brightpath/features/messaging/models/message_models.dart';
import 'package:brightpath/features/messaging/widgets/conversation_tile.dart';
import 'package:brightpath/features/timetable/screens/timetable_slot_card.dart';
import 'package:brightpath/i18n/locale_activation_gate.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'native_a11y_harness.dart';

Widget _row(AttendanceStudent s, {String status = 'present'}) =>
    AttendanceStudentRow(
      student: s,
      status: status,
      enabledStatuses: const ['present', 'absent'],
      onStatusSelected: (_) {},
    );

void main() {
  group('$kNativeA11yReport US-40.3 routed screen wiring', () {
    testWidgets('US-40.3: single-part learner name renders whole', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        a11yHarness(
          child: Scaffold(
            body: _row(
              const AttendanceStudent(
                id: 's1',
                name: 'Wanjiru',
                admissionNumber: 'ADM-0042',
              ),
            ),
          ),
        ),
      );
      expect(find.text('Wanjiru'), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp('Wanjiru')), findsWidgets);
      handle.dispose();
    });

    testWidgets(
      'US-40.3: Arabic name in RTL keeps the Latin admission number isolated',
      (tester) async {
        await tester.pumpWidget(
          a11yHarness(
            direction: TextDirection.rtl,
            child: Scaffold(
              body: _row(
                const AttendanceStudent(
                  id: 's2',
                  name: 'فاطمة الزهراء',
                  // A stored value carrying a bidi override must not escape.
                  admissionNumber: 'ADM-\u202E0043',
                ),
                status: 'absent',
              ),
            ),
          ),
        );
        expect(find.text('فاطمة الزهراء'), findsOneWidget);
        expect(find.text(isolatedInline('ADM-0043')), findsOneWidget);
        expect(find.textContaining('\u202E'), findsNothing);
        expect(tester.takeException(), isNull);
      },
    );

    testWidgets('FR-018: attendance status is an icon-plus-text badge', (
      tester,
    ) async {
      await tester.pumpWidget(
        a11yHarness(
          child: Scaffold(
            body: _row(
              const AttendanceStudent(
                id: 's3',
                name: 'Abebe',
                admissionNumber: 'ADM-0045',
              ),
              status: 'late',
            ),
          ),
        ),
      );
      final badge = tester.widget<SemanticStatusBadge>(
        find.byType(SemanticStatusBadge),
      );
      expect(badge.status, SemanticStatus.warning);
      expect(badge.label, 'Late');
      final token = BrightPathStatusTokens.light.tokenFor(
        SemanticStatus.warning,
      );
      expect(find.byIcon(token.icon), findsOneWidget);
      expect(attendanceSemanticStatus('teleported'), SemanticStatus.unknown);
    });

    testWidgets('FR-018: a marked class shows a Done status badge', (
      tester,
    ) async {
      await tester.pumpWidget(
        a11yHarness(
          child: const Scaffold(
            body: AttendanceClassCard(
              classItem: AttendanceClassItem(
                id: 'c1',
                name: 'Grade 4 Blue',
                subject: '',
                students: 0,
                time: '',
                marked: true,
              ),
              isSelected: false,
              onTap: null,
            ),
          ),
        ),
      );
      final badge = tester.widget<SemanticStatusBadge>(
        find.byType(SemanticStatusBadge),
      );
      expect(badge.status, SemanticStatus.success);
      expect(badge.label, 'Done');
    });

    testWidgets('US-40.3: timetable shows a single-part teacher name', (
      tester,
    ) async {
      await tester.pumpWidget(
        a11yHarness(
          textScale: 2.0,
          child: const Scaffold(
            body: TimetableSlotCard(
              slot: {
                'start_time': '08:00',
                'subjects': {'name': 'Mathematics'},
                'staff': {
                  'profiles': {'full_name': 'Okonkwo'},
                },
                'room': 'B-12',
              },
            ),
          ),
        ),
      );
      expect(find.text('Okonkwo'), findsOneWidget);
      expect(find.text(isolatedInline('B-12')), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('US-40.3: conversation tile renders a single-part name', (
      tester,
    ) async {
      await tester.pumpWidget(
        a11yHarness(
          child: Scaffold(
            body: ConversationTile(
              conversation: Conversation(
                id: 'k1',
                title: 'Chidinma',
                createdAt: DateTime(2026, 11, 12),
              ),
              currentUserId: 'me',
              isSelected: false,
              onTap: () {},
            ),
          ),
        ),
      );
      expect(find.text('Chidinma'), findsOneWidget);
      expect(find.text('C'), findsOneWidget);
    });

    test('US-40.3: initials never split an Ethiopic grapheme', () {
      expect(personInitials('Wanjiru'), 'W');
      expect(personInitials('አበበ ቢቂላ'), 'አቢ');
      expect(personInitials('   '), kNoInitials);
    });

    test('FR-012: non-English locales stay gated off (no reviewed fonts)', () {
      for (final lang in ['ar', 'am', 'fr', 'ha']) {
        final decision = kNativeLocaleGate.decide(Locale(lang));
        expect(decision.admitted, isFalse, reason: lang);
        expect(decision.defects, isNotEmpty, reason: lang);
      }
      expect(kNativeLocaleGate.admits(const Locale('en')), isTrue);
      expect(
        kNativeLocaleGate.directionFor(const Locale('ar')),
        TextDirection.ltr,
      );
    });
  });
}
