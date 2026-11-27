import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/grades/data/grade_pending_overlay.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:flutter_test/flutter_test.dart';

GradeEntryModel _entry(String studentId, double marks) => GradeEntryModel(
      studentId: studentId,
      studentName: studentId,
      marksObtained: marks,
      maxMarks: 100,
    );

SyncOperation _operation({
  String studentId = 'student-1',
  String assessmentId = 'assessment-1',
  String tenantId = 'tenant-1',
  String userId = 'teacher-1',
  double marks = 80,
  int timestamp = 1,
  SyncStatus status = SyncStatus.pending,
}) =>
    SyncOperation(
      id: 'op-$timestamp-$userId-$assessmentId',
      type: SyncOperationType.create,
      table: 'grades',
      entityId: 'grade-$studentId',
      tenantId: tenantId,
      userId: userId,
      timestamp: timestamp,
      status: status,
      data: {
        'student_id': studentId,
        'assessment_id': assessmentId,
        'marks_obtained': marks,
      },
    );

void main() {
  test('newest unresolved mark overlays only its matching student', () {
    final overlaid = overlayPendingGradeEntries(
      entries: [_entry('student-1', 70), _entry('student-2', 60)],
      operations: [
        _operation(marks: 75, timestamp: 1),
        _operation(marks: 80, timestamp: 2),
      ],
      tenantId: 'tenant-1',
      userId: 'teacher-1',
      assessmentId: 'assessment-1',
    );

    expect(overlaid, hasLength(2));
    expect(overlaid.first.marksObtained, 80);
    expect(overlaid.last.marksObtained, 60);
  });

  test('other owners, assessments, and conflicts never overlay the cache', () {
    final overlaid = overlayPendingGradeEntries(
      entries: [_entry('student-1', 70)],
      operations: [
        _operation(userId: 'teacher-2', marks: 91),
        _operation(tenantId: 'tenant-2', marks: 92),
        _operation(assessmentId: 'assessment-2', marks: 93),
        _operation(status: SyncStatus.conflicted, marks: 94),
      ],
      tenantId: 'tenant-1',
      userId: 'teacher-1',
      assessmentId: 'assessment-1',
    );

    expect(overlaid, isNotEmpty);
    expect(overlaid.single.marksObtained, 70);
  });
}
