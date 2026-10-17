// Regression tests for Finding F-023 (conflict detection unreachable):
//   The attendance/grade save services never passed baseUpdatedAt, so the
//   server's 409 stale-write check could never fire for attendance_records /
//   grades — concurrent offline edits silently last-write-win. These tests
//   assert a loaded base version reaches the enqueued op's `_base_updated_at`.
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:brightpath/features/grades/providers/grade_save_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';

class _Recorder {
  final List<SyncOperation> ops = [];
  Future<void> enqueue(SyncOperation op) async => ops.add(op);
  Future<void> enqueueBatch(List<SyncOperation> operations) async =>
      ops.addAll(operations);
}

// Real UUIDs — both save services now refuse non-UUID ids before enqueueing
// (poison-op guard mirroring the sync DTOs' @IsUUID validation).
const kStu1 = '11111111-1111-4111-8111-111111111111';
const kClass = '33333333-3333-4333-8333-333333333333';
const kSubj = '44444444-4444-4444-8444-444444444444';
const kSec = '55555555-5555-4555-8555-555555555555';
const kTerm = '66666666-6666-4666-8666-666666666666';
const kAssess = '77777777-7777-4777-8777-777777777777';
const kAttendanceDay = '2026-06-01';

void main() {
  group('F-023 — attendance offline op carries the base version', () {
    test('baseUpdatedAt reaches the op as _base_updated_at', () async {
      final queue = _Recorder();
      final service = AttendanceSaveService.withDeps(
        apiPost: (_, __) async {},
        isOnline: () => false,
        enqueueSync: queue.enqueue,
        tenantIdProvider: () => 'tenant-1',
        userIdProvider: () => 'teacher-1',
        loadedCalendarDay: kAttendanceDay,
      );

      await service.save(
        classId: kClass,
        students: const [
          AttendanceStudent(id: kStu1, name: 'Ada', admissionNumber: 'A1'),
        ],
        attendance: const {kStu1: true},
        baseUpdatedAt: '2026-06-01T10:00:00.000Z',
      );

      expect(queue.ops, hasLength(1));
      expect(
        queue.ops.single.data['_base_updated_at'],
        '2026-06-01T10:00:00.000Z',
      );
    });

    test('no base version → _base_updated_at omitted (first offline create)',
        () async {
      final queue = _Recorder();
      final service = AttendanceSaveService.withDeps(
        apiPost: (_, __) async {},
        isOnline: () => false,
        enqueueSync: queue.enqueue,
        tenantIdProvider: () => 'tenant-1',
        userIdProvider: () => 'teacher-1',
        loadedCalendarDay: kAttendanceDay,
      );

      await service.save(
        classId: kClass,
        students: const [
          AttendanceStudent(id: kStu1, name: 'Ada', admissionNumber: 'A1'),
        ],
        attendance: const {kStu1: true},
      );

      expect(queue.ops.single.data.containsKey('_base_updated_at'), isFalse);
    });
  });

  group('F-023 — grade offline op carries the per-student base version', () {
    test('per-grade base_updated_at reaches the op as _base_updated_at',
        () async {
      final queue = _Recorder();
      final service = GradeSaveService.withDeps(
        apiPost: (_, __) async {},
        isOnline: () => false,
        enqueueSync: queue.enqueueBatch,
        tenantIdProvider: () => 'tenant-1',
        userIdProvider: () => 'teacher-a',
      );

      final payload = GradeSaveService.buildPayload(
        assessmentId: kAssess,
        tenantId: 'tenant-1',
        subjectId: kSubj,
        termId: kTerm,
        classSectionByStudent: const {kStu1: kSec},
        filledEntries: [
          GradeEntryModel(
            studentId: kStu1,
            studentName: 'Ada',
            maxMarks: 100,
            marksObtained: 80,
          ),
        ],
      );
      // The provider injects per-student base versions onto each grade row.
      (payload['grades'] as List)
          .cast<Map<String, dynamic>>()
          .single['base_updated_at'] = '2026-06-02T09:00:00.000Z';

      await service.save(payload);

      expect(queue.ops, hasLength(1));
      expect(
        queue.ops.single.data['_base_updated_at'],
        '2026-06-02T09:00:00.000Z',
      );
    });

    test('assessment-level base_updated_at applies when no per-grade override',
        () async {
      final queue = _Recorder();
      final service = GradeSaveService.withDeps(
        apiPost: (_, __) async {},
        isOnline: () => false,
        enqueueSync: queue.enqueueBatch,
        tenantIdProvider: () => 'tenant-1',
        userIdProvider: () => 'teacher-a',
      );

      final payload = GradeSaveService.buildPayload(
        assessmentId: kAssess,
        tenantId: 'tenant-1',
        subjectId: kSubj,
        termId: kTerm,
        classSectionByStudent: const {kStu1: kSec},
        baseUpdatedAt: '2026-06-03T08:00:00.000Z',
        filledEntries: [
          GradeEntryModel(
            studentId: kStu1,
            studentName: 'Ada',
            maxMarks: 100,
            marksObtained: 70,
          ),
        ],
      );

      await service.save(payload);
      expect(
        queue.ops.single.data['_base_updated_at'],
        '2026-06-03T08:00:00.000Z',
      );
    });
  });
}
