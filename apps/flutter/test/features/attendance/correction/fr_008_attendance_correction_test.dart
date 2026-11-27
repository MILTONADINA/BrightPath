// FR-008 (BP-UX-STATUS-CORRECTION-001, AC BP-UX-STATUS-CORRECTION-AC-001)
// on native attendance: a committed mark offers "Correct with reason" wired
// to POST /attendance/commits/{id}/corrections with exactly the
// CorrectAttendanceMarkDto fields, Idempotency-Key and body intent_id;
// outcomes by registered code only; deny by default; no in-place undo.
import 'package:brightpath/core/corrections/correction_models.dart';
import 'package:brightpath/features/attendance/correction/attendance_committed_marks.dart';
import 'package:brightpath/features/attendance/correction/attendance_correction_outcome.dart';
import 'package:brightpath/features/attendance/correction/attendance_correction_submitter.dart';
import 'package:brightpath/features/attendance/correction/committed_attendance_mark.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'attendance_correction_harness.dart';

CorrectionRequest _request({String value = 'PRESENT', String? recordId}) =>
    CorrectionRequest(
      aggregate: CorrectionAggregate.attendance,
      recordId: recordId ?? testCommitId,
      operationId: testOperationId,
      baseVersion: 1,
      correctedValue: value,
      reason: 'Arrived after roll call',
      intentId: 'intent-1',
    );

DioException _refusal(String code) => DioException(
      requestOptions: RequestOptions(path: '/x'),
      response: Response(
        requestOptions: RequestOptions(path: '/x'),
        statusCode: 409,
        data: {
          'success': false,
          'error': {'code': code, 'message': 'not read'},
        },
      ),
    );

void main() {
  group('CommittedAttendanceMark', () {
    test('legacy status-only rows are not correctable', () {
      expect(
        CommittedAttendanceMark.fromWire(
          {'status': 'present'},
          learnerName: 'A',
        ),
        isNull,
      );
      expect(
        CommittedAttendanceMark.fromWire(
          {
            'commit_id': testCommitId,
            'learner_id': testLearnerId,
            'version_no': 0,
            'status': 'ABSENT',
          },
          learnerName: 'A',
        ),
        isNull,
      );
    });

    test('the catalogue binding ships null (deny by default)', () {
      expect(attendanceMarkCorrectionOperationId, isNull);
    });
  });

  group('AttendanceCorrectionSubmitter', () {
    test('posts the DTO fields with Idempotency-Key = intent', () async {
      late String sentPath;
      late Map<String, dynamic> sentBody;
      late Map<String, String> sentHeaders;
      final submitter = AttendanceCorrectionSubmitter(
        mark: testMark(),
        post: (path, body, headers) async {
          sentPath = path;
          sentBody = body;
          sentHeaders = headers;
          return Response(
            requestOptions: RequestOptions(path: path),
            data: {
              'commit_id': testCommitId,
              'learner_id': testLearnerId,
              'version_no': 2,
              'status': 'PRESENT',
            },
          );
        },
      );
      final outcome = await submitter.submit(_request());
      expect(sentPath, '/attendance/commits/$testCommitId/corrections');
      expect(sentBody.keys.toSet(), {
        'intent_id',
        'learner_id',
        'base_version_no',
        'status',
        'reason',
      });
      expect(sentBody['base_version_no'], 1);
      expect(sentBody['learner_id'], testLearnerId);
      expect(sentHeaders['Idempotency-Key'], 'intent-1');
      expect(outcome.kind, CorrectionOutcomeKind.committed);
      expect(outcome.newVersion, 2);
    });

    test('refuses another record or an unknown status without sending',
        () async {
      var sent = 0;
      final submitter = AttendanceCorrectionSubmitter(
        mark: testMark(),
        post: (path, body, headers) async {
          sent++;
          throw StateError('must not send');
        },
      );
      expect(
        (await submitter.submit(_request(value: 'LATE'))).kind,
        CorrectionOutcomeKind.rejected,
      );
      expect(
        (await submitter.submit(_request(recordId: 'other'))).kind,
        CorrectionOutcomeKind.rejected,
      );
      expect(sent, 0);
    });

    test('a success without a proven new version is indeterminate', () async {
      final submitter = AttendanceCorrectionSubmitter(
        mark: testMark(),
        post: (path, body, headers) async => Response(
          requestOptions: RequestOptions(path: path),
          data: <String, dynamic>{},
        ),
      );
      expect(
        (await submitter.submit(_request())).kind,
        CorrectionOutcomeKind.indeterminate,
      );
    });

    test('outcomes follow the registered code, never the status', () {
      expect(
        attendanceCorrectionOutcomeOf(
          _refusal('ATTENDANCE_CORRECTION_CONFLICT'),
        ).kind,
        CorrectionOutcomeKind.conflict,
      );
      expect(
        attendanceCorrectionOutcomeOf(
          _refusal('ATTENDANCE_CORRECTION_WINDOW_CLOSED'),
        ).kind,
        CorrectionOutcomeKind.rejected,
      );
      expect(
        attendanceCorrectionOutcomeOf(_refusal('RELEASE.OPERATION.DISABLED'))
            .kind,
        CorrectionOutcomeKind.disabled,
      );
      expect(
        attendanceCorrectionOutcomeOf(_refusal('SOMETHING_NEW')).kind,
        CorrectionOutcomeKind.indeterminate,
      );
    });

    test('a connection failure is not sent; a timeout is indeterminate', () {
      final options = RequestOptions(path: '/x');
      expect(
        attendanceCorrectionOutcomeOf(
          DioException.connectionError(
            requestOptions: options,
            reason: 'offline',
          ),
        ).kind,
        CorrectionOutcomeKind.notSent,
      );
      expect(
        attendanceCorrectionOutcomeOf(
          DioException(
            requestOptions: options,
            type: DioExceptionType.receiveTimeout,
          ),
        ).kind,
        CorrectionOutcomeKind.indeterminate,
      );
    });
  });

  group('AttendanceCommittedMarksList', () {
    testWidgets('renders no correction action while the operation is unbound',
        (tester) async {
      await pumpAdmitted(
        tester,
        AttendanceCommittedMarksList(marks: [testMark()]),
      );
      expect(find.text('Amina K.'), findsOneWidget);
      expect(find.text('Correct with reason'), findsNothing);
    });

    testWidgets('tapping a committed row never changes it in place',
        (tester) async {
      await pumpAdmitted(
        tester,
        AttendanceCommittedMarksList(
          marks: [testMark()],
          operationId: testOperationId,
        ),
      );
      await tester.tap(find.text('Amina K.'));
      await tester.pumpAndSettle();
      expect(find.text('Absent, version 1'), findsOneWidget);
      expect(find.textContaining('Undo'), findsNothing);
      expect(find.text('Correct with reason'), findsOneWidget);
    });
  });
}
