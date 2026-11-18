/// A committed attendance mark as the correction route addresses it
/// (feature 41 FR-008; backend `POST /attendance/commits/:id/corrections`,
/// `CorrectAttendanceMarkDto`).
///
/// A committed mark is never toggled, edited or undone in place: a change is
/// an appended, reasoned version. A mark is correctable only when the screen
/// holds the wire facts the DTO needs, named as in the backend
/// `CorrectionView`: `commit_id`, `learner_id`, `version_no` (1 = commit
/// mark, n = correction n) and `status`. Legacy `attendance_records` rows
/// carry none of these and are never offered a correction.
library;

import '../../../core/corrections/correction_models.dart';

/// Catalogue operation id of the attendance mark correction. Deny by
/// default: no signed catalogue publishes it yet (ADR-007 not accepted), so
/// it is null and [CorrectWithReasonButton] never renders for it.
const String? attendanceMarkCorrectionOperationId = null;

/// backend `COMMIT_MARK_STATUSES`.
const attendanceCorrectionStatuses = ['PRESENT', 'ABSENT', 'EXCUSED'];

final _uuid = RegExp(
  r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
  caseSensitive: false,
);

class CommittedAttendanceMark {
  final String commitId;
  final String learnerId;
  final int versionNo;
  final String status;
  final String learnerName;

  const CommittedAttendanceMark({
    required this.commitId,
    required this.learnerId,
    required this.versionNo,
    required this.status,
    required this.learnerName,
  });

  /// Null unless every correction fact is present and well formed.
  static CommittedAttendanceMark? fromWire(
    Map<String, dynamic> row, {
    required String learnerName,
  }) {
    final commitId = row['commit_id'];
    final learnerId = row['learner_id'];
    final version = row['version_no'];
    final status = row['status'];
    if (commitId is! String || !_uuid.hasMatch(commitId)) return null;
    if (learnerId is! String || !_uuid.hasMatch(learnerId)) return null;
    if (version is! int || version < 1) return null;
    if (status is! String || !attendanceCorrectionStatuses.contains(status)) {
      return null;
    }
    return CommittedAttendanceMark(
      commitId: commitId,
      learnerId: learnerId,
      versionNo: version,
      status: status,
      learnerName: learnerName,
    );
  }

  /// The mark after an appended correction; the committed one is history.
  CommittedAttendanceMark appended(int newVersion, String newStatus) =>
      CommittedAttendanceMark(
        commitId: commitId,
        learnerId: learnerId,
        versionNo: newVersion,
        status: newStatus,
        learnerName: learnerName,
      );
}

/// The DTO body other than `reason` and `intent_id`, which the submitter
/// adds from the sheet's request.
Map<String, dynamic> attendanceCorrectionBody(
  CommittedAttendanceMark mark,
  CorrectionRequest request,
) =>
    {
      'intent_id': request.intentId,
      'learner_id': mark.learnerId,
      'base_version_no': request.baseVersion,
      'status': request.correctedValue,
      'reason': request.reason,
    };

/// The shared sheet's target for [mark]; [labelOf] gives a status label.
CorrectionTarget attendanceCorrectionTarget(
  CommittedAttendanceMark mark, {
  required String Function(String status) labelOf,
  String? operationId = attendanceMarkCorrectionOperationId,
}) =>
    CorrectionTarget(
      aggregate: CorrectionAggregate.attendance,
      recordId: mark.commitId,
      operationId: operationId,
      committedVersion: mark.versionNo,
      recordLabel: 'Attendance, ${mark.learnerName}',
      priorValue: mark.status,
      priorValueLabel: labelOf(mark.status),
      choices: [
        for (final s in attendanceCorrectionStatuses)
          CorrectionChoice(value: s, label: labelOf(s)),
      ],
    );
