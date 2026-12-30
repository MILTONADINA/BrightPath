// US-41.4 (AC BP-UX-STATUS-CORRECTION-AC-001) on native attendance: long
// after commit an authorized actor still gets "Correct with reason"; the
// correction appends a version, the row shows it, there is no undo, and the
// next correction is based on the appended version with a new intent.
import 'package:brightpath/core/corrections/correction_models.dart';
import 'package:brightpath/core/corrections/correction_submitter.dart';
import 'package:brightpath/features/attendance/correction/attendance_committed_marks.dart';
import 'package:brightpath/features/attendance/correction/attendance_correction_submitter.dart';
import 'package:brightpath/features/attendance/correction/committed_attendance_mark.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'attendance_correction_harness.dart';

void main() {
  testWidgets('appends version 2, shows it, and bases the next on it',
      (tester) async {
    final bodies = <Map<String, dynamic>>[];
    final headers = <Map<String, String>>[];
    CorrectionSubmitter submitterFor(
      CommittedAttendanceMark mark,
      void Function(CommittedAttendanceMark next) onCommitted,
    ) =>
        AttendanceCorrectionSubmitter(
          mark: mark,
          onCommitted: onCommitted,
          post: (path, body, h) async {
            bodies.add(body);
            headers.add(h);
            return Response(
              requestOptions: RequestOptions(path: path),
              data: {
                'commit_id': testCommitId,
                'learner_id': testLearnerId,
                'version_no': (body['base_version_no'] as int) + 1,
                'status': body['status'],
              },
            );
          },
        );

    await pumpAdmitted(
      tester,
      AttendanceCommittedMarksList(
        marks: [testMark()],
        operationId: testOperationId,
        submitterFor: submitterFor,
      ),
    );

    await tester.tap(find.text('Correct with reason'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Present'));
    await tester.enterText(find.byType(TextFormField), 'Arrived late');
    await tester.tap(find.text('Submit correction'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Undo'), findsNothing);
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();

    expect(find.text('Present, version 2'), findsOneWidget);
    expect(find.text('Absent, version 1'), findsNothing);

    await tester.tap(find.text('Correct with reason'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Excused'));
    await tester.enterText(find.byType(TextFormField), 'Parent note');
    await tester.tap(find.text('Submit correction'));
    await tester.pumpAndSettle();

    expect(bodies, hasLength(2));
    expect(bodies[0]['base_version_no'], 1);
    expect(bodies[1]['base_version_no'], 2);
    expect(bodies[1]['intent_id'], isNot(bodies[0]['intent_id']));
    expect(headers[1]['Idempotency-Key'], bodies[1]['intent_id']);
    expect(CorrectionAggregate.attendance.wireName, 'attendance');
  });

  testWidgets('without the admitted operation nothing is offered',
      (tester) async {
    await pumpAdmitted(
      tester,
      AttendanceCommittedMarksList(
        marks: [testMark()],
        operationId: testOperationId,
      ),
      admitted: const {'teacher', 'admin'},
    );
    expect(find.text('Correct with reason'), findsNothing);
  });
}
