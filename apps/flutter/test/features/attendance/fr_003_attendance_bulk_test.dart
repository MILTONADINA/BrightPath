// Row FR-003 (BP-ATTENDANCE-BULK-001): bulk marking is only available if
// separately approved; no approved source exists, so the native app offers no
// mark-all control and never reports "All present" while anyone is unmarked.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_header.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_bar.dart';
import 'package:brightpath/features/attendance/screens/attendance_student_row.dart';

void main() {
  testWidgets('no mark-all control is rendered anywhere on the register',
      (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Column(
            children: [
              AttendanceHeader(
                className: 'P4 Blue',
                presentCount: 0,
                absentCount: 0,
                unmarkedCount: 2,
                useAllPresentLabel: true,
                date: DateTime(2026, 11, 10),
              ),
              AttendanceStudentRow(
                student: const AttendanceStudent(
                  id: 'l1',
                  name: 'Kwame Asante',
                  admissionNumber: 'A1',
                ),
                status: attendanceUnmarked,
                enabledStatuses: const ['present', 'absent'],
                onStatusSelected: (_) {},
              ),
              AttendanceSaveBar(
                presentCount: 0,
                absentCount: 0,
                unmarkedCount: 2,
                isSaving: false,
                onSave: () {},
              ),
            ],
          ),
        ),
      ),
    );
    expect(find.textContaining(RegExp('mark all', caseSensitive: false)),
        findsNothing);
    expect(find.text('All Present'), findsNothing);
  });
}
