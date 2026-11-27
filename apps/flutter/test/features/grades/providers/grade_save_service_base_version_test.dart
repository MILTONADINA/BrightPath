// Regression tests for Finding F-023 (conflict detection unreachable):
//   The attendance/grade save services never passed baseUpdatedAt, so the
//   server's 409 stale-write check could never fire for attendance_records /
//   grades — concurrent offline edits silently last-write-win. These tests
//   assert a loaded base version reaches the enqueued op's `_base_updated_at`.
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/attendance/data/attendance_configured_roster.dart';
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

void main() {
  // Feature 01 FR-002: attendance is one configured-session commit fenced by
  // the roster version it was taken against; offline saves are refused, so
  // the base version travels in the commit body instead of a queued op.
  group('F-023 — attendance commit carries the base roster version', () {
    ConfiguredAttendanceRoster roster(int version) =>
        ConfiguredAttendanceRoster(
          session: ConfiguredAttendanceSession(
            id: kClass,
            rosterVersion: version,
            policyVersionId: 'policy-1',
            status: 'open',
          ),
          entries: const [
            ConfiguredRosterEntry(learnerId: kStu1, status: 'UNMARKED'),
          ],
          enabledStatuses: const ['present', 'absent', 'excused'],
        );

    test('the loaded roster version reaches the commit as base_roster_version',
        () async {
      final bodies = <Map<String, dynamic>>[];
      final service = AttendanceSaveService.withDeps(
        post: (_, body) async {
          bodies.add(body);
          return null;
        },
        isOnline: () => true,
      );

      await service.save(
        roster: roster(9),
        attendance: const {kStu1: 'present'},
        intentId: 'intent-1',
      );

      expect(bodies, hasLength(1));
      expect(bodies.single['base_roster_version'], 9);
      expect(bodies.single['policy_version_id'], 'policy-1');
    });

    test('offline: refused, so no unversioned write is ever created', () async {
      final bodies = <Map<String, dynamic>>[];
      final service = AttendanceSaveService.withDeps(
        post: (_, body) async {
          bodies.add(body);
          return null;
        },
        isOnline: () => false,
      );

      final result = await service.save(
        roster: roster(9),
        attendance: const {kStu1: 'present'},
        intentId: 'intent-1',
      );

      expect(result.success, isFalse);
      expect(result.errorMessage, attendanceOfflineSaveRefusedMessage);
      expect(bodies, isEmpty);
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
