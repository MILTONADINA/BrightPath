// FR-012 (BP-ATTENDANCE-POLICY-001, LB-07-ATTENDANCE): no "mark all present"
// and no default-present. Every learner starts UNMARKED and is marked
// deliberately; saving stays blocked until every learner is marked.
import 'dart:io';

import 'package:brightpath/features/attendance/screens/attendance_marks.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_bar.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:brightpath/features/attendance/screens/attendance_student_row.dart';
import 'package:brightpath/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

const _a = AttendanceStudent(
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Amina',
  admissionNumber: 'A1',
);
const _b = AttendanceStudent(
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Baraka',
  admissionNumber: 'B1',
);

Widget _app(Widget child) => MaterialApp(
  localizationsDelegates: AppLocalizations.localizationsDelegates,
  supportedLocales: AppLocalizations.supportedLocales,
  home: Scaffold(body: child),
);

void main() {
  group('FR-012 every learner starts UNMARKED', () {
    test('a learner without a server mark is not defaulted to present', () {
      final marks = attendanceMarksFromServer(
        const [_a, _b],
        {_a.id: 'absent'},
      );
      expect(marks, {_a.id: 'absent'});
      expect(marks.containsKey(_b.id), isFalse);
      expect(attendanceUnmarkedCount(const [_a, _b], marks), 1);
    });

    test('an unknown server status leaves the learner UNMARKED', () {
      final marks = attendanceMarksFromServer(const [_a], {_a.id: 'bogus'});
      expect(marks, isEmpty);
    });

    test('one tap marks one learner deliberately', () {
      expect(nextDeliberateMark(null), 'present');
      expect(nextDeliberateMark('present'), 'absent');
      expect(nextDeliberateMark('absent'), 'present');
    });

    test(
      'the register sources hold no default-present fallback or mark-all',
      () {
        final dir = Directory('lib/features/attendance/screens');
        for (final file in dir.listSync().whereType<File>()) {
          final source = file.readAsStringSync();
          expect(source.contains("?? 'present'"), isFalse, reason: file.path);
          expect(source.contains('allPresent'), isFalse, reason: file.path);
          expect(
            source.contains('useAllPresentLabel'),
            isFalse,
            reason: file.path,
          );
        }
      },
    );
  });

  group('FR-012 save is blocked until every learner is marked', () {
    testWidgets('the save button is disabled with an unmarked learner', (
      tester,
    ) async {
      var saved = false;
      await tester.pumpWidget(
        _app(
          AttendanceSaveBar(
            presentCount: 1,
            absentCount: 0,
            unmarkedCount: 1,
            isSaving: false,
            onSave: () => saved = true,
          ),
        ),
      );
      final button = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(button.onPressed, isNull);
      expect(
        find.byKey(const Key('attendance-unmarked-count')),
        findsOneWidget,
      );
      expect(saved, isFalse);
    });

    testWidgets('an unmarked row shows UNMARKED, not a present tick', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          AttendanceStudentRow(
            student: _a,
            isPresent: false,
            status: null,
            onToggle: () {},
          ),
        ),
      );
      expect(find.byKey(Key('attendance-unmarked-${_a.id}')), findsOneWidget);
      expect(find.byIcon(Icons.check_circle), findsNothing);
      expect(find.byIcon(Icons.cancel), findsNothing);
    });

    test('the save service refuses a roster with an unmarked learner and sends nothing', () async {
      var posted = 0;
      var queued = 0;
      final service = AttendanceSaveService.withDeps(
        apiPost: (_, __) async => posted++,
        isOnline: () => true,
        enqueueSync: (_) async => queued++,
        tenantIdProvider: () => '33333333-3333-4333-8333-333333333333',
        userIdProvider: () => '44444444-4444-4444-8444-444444444444',
        loadedCalendarDay: '2026-11-12',
      );
      final result = await service.save(
        classId: '55555555-5555-4555-8555-555555555555',
        students: const [_a, _b],
        attendance: {_a.id: 'present'},
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, contains('not marked'));
      expect(posted, 0);
      expect(queued, 0);
    });
  });
}
