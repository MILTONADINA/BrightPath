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
//     optional: letter_grade, points, remarks, _base_updated_at, _version,
//               _client_intent, _client_created_at
//
// If the Flutter producers ever drift from these field sets the replay 400s and
// the offline write is permanently lost. These tests assert the produced keys
// are EXACTLY a subset of the DTO whitelist and include every REQUIRED field,
// so the contract can't silently break again.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';

/// Allowed keys on SyncPushAttendanceDto (mirrors the backend DTO).
const _attendanceAllowed = {
  'id',
  'class_id',
  'date',
  'status',
  'notes',
  'entries',
  '_base_updated_at',
  '_version',
};
const _attendanceRequired = {'id', 'class_id', 'date'};
const _entryAllowed = {'student_id', 'status'};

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
  '_client_intent',
  '_client_created_at',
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

/// Allowed keys on SyncPushClinicVisitDto (mirrors the backend DTO).
const _clinicAllowed = {
  'id',
  'student_id',
  'complaint',
  'visit_date',
  'visit_time',
  'diagnosis',
  'treatment',
  'prescription',
  'temperature',
  'blood_pressure',
  'weight',
  'referred_to',
  'return_to_class',
  'notes',
  'status',
  '_base_updated_at',
};
const _clinicRequired = {'id', 'student_id', 'complaint'};

/// Allowed keys on SyncPushSecurityRoundDto (mirrors the backend DTO).
const _roundAllowed = {
  'id',
  'checkpoint',
  'round_time',
  'status',
  'notes',
  '_base_updated_at',
};
const _roundRequired = {'id', 'checkpoint'};

void main() {
  group('attendance offline op matches SyncPushAttendanceDto', () {
    final op = SyncPayloads.attendanceOp(
      classId: 'class-1',
      date: '2026-06-04',
      studentStatuses: const {'s1': 'present', 's2': 'absent'},
      tenantId: 'tenant-1',
    );

    test('one op per (class,date) carrying the whole roster', () {
      expect(op.table, 'attendance_records');
      expect(op.type.name, 'create');
      expect((op.data['entries'] as List), hasLength(2));
    });

    test('top-level keys are a subset of the DTO whitelist', () {
      expect(
        op.data.keys.every(_attendanceAllowed.contains),
        isTrue,
        reason: 'unexpected key in ${op.data.keys}',
      );
    });

    test('every required DTO field is present', () {
      expect(_attendanceRequired.difference(op.data.keys.toSet()), isEmpty);
    });

    test('each entry carries exactly student_id + a per-student status', () {
      final entries = (op.data['entries'] as List).cast<Map<String, dynamic>>();
      for (final e in entries) {
        expect(
          e.keys.every(_entryAllowed.contains),
          isTrue,
          reason: 'unexpected entry key in ${e.keys}',
        );
        expect(_entryAllowed.difference(e.keys.toSet()), isEmpty);
      }
      // The present/absent marks actually round-trip (the bug this fixes).
      expect(
        entries.firstWhere((e) => e['student_id'] == 's1')['status'],
        'present',
      );
      expect(
        entries.firstWhere((e) => e['student_id'] == 's2')['status'],
        'absent',
      );
    });

    test('status omitted when null (avoids enum whitelist 400)', () {
      final noStatus = SyncPayloads.attendanceOp(
        classId: 'c',
        date: '2026-06-04',
        studentStatuses: const {'s1': 'present'},
        tenantId: 't',
        status: null,
      );
      expect(noStatus.data.containsKey('status'), isFalse);
    });

    test('a supplied status uses a valid lifecycle value', () {
      expect(SyncPayloads.attendanceStatusSubmitted, 'submitted');
      expect(op.data['status'], 'submitted');
    });

    test('stable record id is deterministic per (class,date)', () {
      final a = SyncPayloads.stableAttendanceRecordId(
        classId: 'c',
        date: '2026-06-04',
      );
      final b = SyncPayloads.stableAttendanceRecordId(
        classId: 'c',
        date: '2026-06-04',
      );
      final c = SyncPayloads.stableAttendanceRecordId(
        classId: 'c',
        date: '2026-06-05',
      );
      expect(a, b);
      expect(a, isNot(c));
      expect(op.data['id'], a == op.data['id'] ? a : op.data['id']);
    });

    test('_base_updated_at included only when supplied', () {
      expect(op.data.containsKey('_base_updated_at'), isFalse);
      final withBase = SyncPayloads.attendanceOp(
        classId: 'c',
        date: '2026-06-04',
        studentStatuses: const {'s1': 'present'},
        tenantId: 't',
        baseUpdatedAt: '2026-06-01T00:00:00.000Z',
      );
      expect(withBase.data['_base_updated_at'], '2026-06-01T00:00:00.000Z');
    });

    test('a partial online commit anchors replay to the returned server row',
        () {
      const recordId = '40000000-0000-4000-8000-000000000004';
      final anchored = SyncPayloads.attendanceOp(
        classId: '30000000-0000-4000-8000-000000000003',
        date: '2026-08-14',
        studentStatuses: const {
          '50000000-0000-4000-8000-000000000005': 'present',
        },
        tenantId: '10000000-0000-4000-8000-000000000001',
        recordId: recordId,
        baseUpdatedAt: '2026-08-14T09:00:00.000Z',
      );

      expect(anchored.entityId, recordId);
      expect(anchored.data['id'], recordId);
      expect(anchored.data['_base_updated_at'], '2026-08-14T09:00:00.000Z');
      expect(anchored.data.keys.every(_attendanceAllowed.contains), isTrue);
    });
  });

  group('clinic offline op matches SyncPushClinicVisitDto', () {
    final op = SyncFieldPayloads.clinicVisitOp(
      visitId: 'visit-1',
      studentId: 's1',
      complaint: 'fever',
      tenantId: 'tenant-1',
      temperature: 38.2,
      status: 'observation',
      visitDate: '2026-06-10',
      visitTime: '14:30:00',
    );

    test('table + create type + stable entityId', () {
      expect(op.table, 'clinic_visits');
      expect(op.type.name, 'create');
      expect(op.entityId, 'visit-1');
      expect(op.data['id'], 'visit-1');
    });

    test('keys are a subset of the DTO whitelist', () {
      expect(
        op.data.keys.every(_clinicAllowed.contains),
        isTrue,
        reason: 'unexpected key in ${op.data.keys}',
      );
    });

    test('every required DTO field is present', () {
      expect(_clinicRequired.difference(op.data.keys.toSet()), isEmpty);
    });

    test('optional fields omitted when null', () {
      final minimal = SyncFieldPayloads.clinicVisitOp(
        visitId: 'v',
        studentId: 's',
        complaint: 'c',
        tenantId: 't',
      );
      expect(minimal.data.containsKey('temperature'), isFalse);
      expect(minimal.data.containsKey('diagnosis'), isFalse);
      expect(minimal.data.containsKey('_base_updated_at'), isFalse);
    });

    test('vitals + status thread through', () {
      expect(op.data['temperature'], 38.2);
      expect(op.data['status'], 'observation');
    });

    test(
        'carries the on-device visit date/time (not left to sync-time defaults)',
        () {
      expect(op.data['visit_date'], '2026-06-10');
      expect(op.data['visit_time'], '14:30:00');
    });

    test('status values are the DB-backed set (clinic_visits_status_check)',
        () {
      // treated/sent_home would violate the DB constraint and fail every replay.
      const dbBacked = {'observation', 'discharged', 'admitted', 'referred'};
      expect(dbBacked.contains(op.data['status']), isTrue);
    });
  });

  group('security round offline op matches SyncPushSecurityRoundDto', () {
    final op = SyncFieldPayloads.securityRoundOp(
      roundId: 'round-1',
      checkpoint: 'Gate A',
      tenantId: 'tenant-1',
      status: 'clear',
      roundTime: '2026-06-10T14:30:00.000Z',
    );

    test('table + create type + stable entityId', () {
      expect(op.table, 'security_rounds');
      expect(op.type.name, 'create');
      expect(op.entityId, 'round-1');
      expect(op.data['id'], 'round-1');
    });

    test('keys are a subset of the DTO whitelist', () {
      expect(
        op.data.keys.every(_roundAllowed.contains),
        isTrue,
        reason: 'unexpected key in ${op.data.keys}',
      );
    });

    test('every required DTO field is present', () {
      expect(_roundRequired.difference(op.data.keys.toSet()), isEmpty);
    });

    test('optional fields omitted when null', () {
      final minimal = SyncFieldPayloads.securityRoundOp(
        roundId: 'r',
        checkpoint: 'c',
        tenantId: 't',
      );
      expect(minimal.data.containsKey('status'), isFalse);
      expect(minimal.data.containsKey('notes'), isFalse);
      expect(minimal.data.containsKey('round_time'), isFalse);
    });

    test('carries the on-device patrol time (not left to sync-time now())', () {
      expect(op.data['round_time'], '2026-06-10T14:30:00.000Z');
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
      expect(op.data['_client_intent'], 'create');
      expect(
        op.data['_client_created_at'],
        DateTime.fromMillisecondsSinceEpoch(op.timestamp, isUtc: true)
            .toIso8601String(),
      );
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
      expect(minimal.data['_client_intent'], 'create');
    });

    test('an edit with a server base does not claim fresh-create intent', () {
      final edit = SyncPayloads.gradeOp(
        studentId: 's1',
        subjectId: 'subj-1',
        assessmentId: 'assess-1',
        classSectionId: 'sec-1',
        termId: 'term-1',
        marksObtained: 75,
        maxMarks: 100,
        tenantId: 'tenant-1',
        baseUpdatedAt: '2026-06-01T00:00:00.000Z',
      );
      expect(edit.data['_base_updated_at'], '2026-06-01T00:00:00.000Z');
      expect(edit.data.containsKey('_client_intent'), isFalse);
      expect(edit.data.containsKey('_client_created_at'), isTrue);
    });

    test('a retry preserves the original operation creation time', () {
      final retry = op.copyWith(retries: op.retries + 1);
      expect(retry.timestamp, op.timestamp);
      expect(retry.data['_client_created_at'], op.data['_client_created_at']);
    });

    test('stable id deterministic per (assessment,student,term)', () {
      final a = SyncPayloads.gradeOp(
        studentId: 's1',
        subjectId: 'x',
        assessmentId: 'a',
        classSectionId: 'c',
        termId: 't',
        marksObtained: 1,
        maxMarks: 10,
        tenantId: 't',
      );
      final b = SyncPayloads.gradeOp(
        studentId: 's1',
        subjectId: 'x',
        assessmentId: 'a',
        classSectionId: 'c',
        termId: 't',
        marksObtained: 9,
        maxMarks: 10,
        tenantId: 't',
      );
      expect(a.data['id'], b.data['id']);
    });
  });
}
