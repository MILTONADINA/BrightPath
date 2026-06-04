// test/core/offline/sync_payloads_contract_test.dart
//
// CONTRACT GUARD for Finding #1 (offline replay data loss).
//
// The offline sync replay POSTs SyncOperation.data verbatim to
// /sync/record/:table, where the backend validates it with
// forbidNonWhitelisted:true against the SINGLE-RECORD DTOs:
//
//   attendance_records → SyncPushAttendanceDto
//     required: id, class_id, date   optional: status, notes,
//                                               _base_updated_at, _version
//   grades → SyncPushGradeDto
//     required: id, student_id, subject_id, assessment_id, class_section_id,
//               term_id, marks_obtained, max_marks
//     optional: letter_grade, points, remarks, _base_updated_at, _version
//
// If the Flutter producers ever drift from these field sets the replay 400s and
// the offline write is permanently lost. These tests assert the produced keys
// are EXACTLY a subset of the DTO whitelist and include every REQUIRED field,
// so the contract can't silently break again.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';

/// Allowed keys on SyncPushAttendanceDto (mirrors the backend DTO).
const _attendanceAllowed = {
  'id',
  'class_id',
  'date',
  'status',
  'notes',
  '_base_updated_at',
  '_version',
};
const _attendanceRequired = {'id', 'class_id', 'date'};

/// Allowed keys on SyncPushGradeDto (mirrors the backend DTO).
const _gradeAllowed = {
  'id',
  'student_id',
  'subject_id',
  'assessment_id',
  'class_section_id',
  'term_id',
  'marks_obtained',
  'max_marks',
  'letter_grade',
  'points',
  'remarks',
  '_base_updated_at',
  '_version',
};
const _gradeRequired = {
  'id',
  'student_id',
  'subject_id',
  'assessment_id',
  'class_section_id',
  'term_id',
  'marks_obtained',
  'max_marks',
};

void main() {
  group('attendance offline op matches SyncPushAttendanceDto', () {
    final ops = SyncPayloads.attendanceOps(
      classId: 'class-1',
      date: '2026-06-04',
      studentIds: const ['s1', 's2'],
      tenantId: 'tenant-1',
    );

    test('one op per student', () => expect(ops, hasLength(2)));

    test('table + create type', () {
      for (final op in ops) {
        expect(op.table, 'attendance_records');
        expect(op.type.name, 'create');
      }
    });

    test('keys are a subset of the DTO whitelist', () {
      for (final op in ops) {
        expect(
          op.data.keys.every(_attendanceAllowed.contains),
          isTrue,
          reason: 'unexpected key in ${op.data.keys}',
        );
      }
    });

    test('every required DTO field is present', () {
      for (final op in ops) {
        expect(_attendanceRequired.difference(op.data.keys.toSet()), isEmpty);
      }
    });

    test('status omitted when null (avoids enum whitelist 400)', () {
      final noStatus = SyncPayloads.attendanceOps(
        classId: 'c',
        date: '2026-06-04',
        studentIds: const ['s1'],
        tenantId: 't',
        status: null,
      );
      expect(noStatus.single.data.containsKey('status'), isFalse);
    });

    test('a supplied status uses a valid lifecycle value', () {
      // present/absent are NOT valid attendance_records DTO statuses.
      expect(SyncPayloads.attendanceStatusSubmitted, 'submitted');
      expect(ops.first.data['status'], 'submitted');
    });

    test('stable id is deterministic per (class,date,student)', () {
      final a = SyncPayloads.stableAttendanceId(
        classId: 'c', date: '2026-06-04', studentId: 's1',);
      final b = SyncPayloads.stableAttendanceId(
        classId: 'c', date: '2026-06-04', studentId: 's1',);
      final c = SyncPayloads.stableAttendanceId(
        classId: 'c', date: '2026-06-04', studentId: 's2',);
      expect(a, b);
      expect(a, isNot(c));
      expect(ops.first.data['id'], isNot(ops.last.data['id']));
    });

    test('_base_updated_at included only when supplied', () {
      expect(ops.first.data.containsKey('_base_updated_at'), isFalse);
      final withBase = SyncPayloads.attendanceOps(
        classId: 'c',
        date: '2026-06-04',
        studentIds: const ['s1'],
        tenantId: 't',
        baseUpdatedAt: '2026-06-01T00:00:00.000Z',
      );
      expect(
        withBase.single.data['_base_updated_at'],
        '2026-06-01T00:00:00.000Z',
      );
    });
  });

  group('grade offline op matches SyncPushGradeDto', () {
    final op = SyncPayloads.gradeOp(
      studentId: 's1',
      subjectId: 'subj-1',
      assessmentId: 'assess-1',
      classSectionId: 'sec-1',
      termId: 'term-1',
      marksObtained: 80,
      maxMarks: 100,
      tenantId: 'tenant-1',
      letterGrade: 'B',
      remarks: 'good',
    );

    test('table + create type', () {
      expect(op.table, 'grades');
      expect(op.type.name, 'create');
    });

    test('keys are a subset of the DTO whitelist', () {
      expect(
        op.data.keys.every(_gradeAllowed.contains),
        isTrue,
        reason: 'unexpected key in ${op.data.keys}',
      );
    });

    test('every required DTO field is present', () {
      expect(_gradeRequired.difference(op.data.keys.toSet()), isEmpty);
    });

    test('values are threaded through correctly', () {
      expect(op.data['student_id'], 's1');
      expect(op.data['subject_id'], 'subj-1');
      expect(op.data['assessment_id'], 'assess-1');
      expect(op.data['class_section_id'], 'sec-1');
      expect(op.data['term_id'], 'term-1');
      expect(op.data['marks_obtained'], 80);
      expect(op.data['max_marks'], 100);
      expect(op.data['letter_grade'], 'B');
      expect(op.data['remarks'], 'good');
    });

    test('optional fields omitted when null', () {
      final minimal = SyncPayloads.gradeOp(
        studentId: 's1',
        subjectId: 'subj-1',
        assessmentId: 'assess-1',
        classSectionId: 'sec-1',
        termId: 'term-1',
        marksObtained: 50,
        maxMarks: 100,
        tenantId: 't',
      );
      expect(minimal.data.containsKey('letter_grade'), isFalse);
      expect(minimal.data.containsKey('remarks'), isFalse);
      expect(minimal.data.containsKey('_base_updated_at'), isFalse);
    });

    test('stable id deterministic per (assessment,student,term)', () {
      final a = SyncPayloads.gradeOp(
        studentId: 's1', subjectId: 'x', assessmentId: 'a',
        classSectionId: 'c', termId: 't', marksObtained: 1, maxMarks: 10,
        tenantId: 't',);
      final b = SyncPayloads.gradeOp(
        studentId: 's1', subjectId: 'x', assessmentId: 'a',
        classSectionId: 'c', termId: 't', marksObtained: 9, maxMarks: 10,
        tenantId: 't',);
      expect(a.data['id'], b.data['id']);
    });
  });
}
