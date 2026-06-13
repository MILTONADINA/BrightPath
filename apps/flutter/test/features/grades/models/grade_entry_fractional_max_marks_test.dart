// Regression for R14-08:
//
// `assessments.max_marks` and `grades.max_marks` are Prisma `Int` columns, and
// BOTH grade-write DTOs enforce `@IsInt()` on max_marks
// (backend/src/grades/dto/create-grade.dto.ts + sync-push-grade.dto.ts). The
// assessment-create DTO formerly accepted a fractional max (`@IsNumber`), so an
// assessment scored out of e.g. 7.5 could exist — and the Flutter grade model +
// offline sync payload emitted that fractional max verbatim. On the OFFLINE
// path that produced a poison op: the replay 400s on `@IsInt`, a 400 is NOT a
// connectivity error (sync_retry_policy), so SyncService burns the retry budget
// and the teacher's marks are silently lost.
//
// These tests pin the schema-aligned behaviour: every max_marks the Flutter
// models/payload emit is an INTEGER, while marks_obtained stays fractional
// (grades.marks_obtained is Decimal(6,2)). They FAIL against the old code that
// serialized maxMarks as a raw double.

import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';

bool _isWholeNumberInt(Object? v) =>
    v is int || (v is double && v == v.roundToDouble());

void main() {
  group('R14-08 fractional max_marks never reaches an @IsInt grade write', () {
    test('AssessmentInfo.fromJson rounds a fractional max to a whole number',
        () {
      final info = AssessmentInfo.fromJson({
        'id': 'assess-1',
        'name': 'Continuous Assessment',
        'max_marks': 7.5,
      });
      // Rounds 7.5 -> 8 so the in-memory model can't carry a fractional max.
      expect(info.maxMarks, 8.0);
      // And what it serializes back out is integer-valued.
      expect(info.toJson()['max_marks'], 8);
    });

    test('AssessmentInfo.toJson emits an integer max_marks', () {
      const info = AssessmentInfo(id: 'a', name: 'CA', maxMarks: 12.5);
      final json = info.toJson();
      expect(json['max_marks'], 13); // 12.5 -> 13 (round half away from zero)
      expect(json['max_marks'], isA<int>());
    });

    test('GradeEntryModel.toJson emits an integer max_marks (Int column)', () {
      final entry = GradeEntryModel(
        studentId: 's-1',
        studentName: 'Amina',
        maxMarks: 20.5,
        marksObtained: 18.5,
        letterGrade: 'A',
      );
      final json = entry.toJson();
      // max_marks is the Int column -> integer on the wire.
      expect(json['max_marks'], 21);
      expect(json['max_marks'], isA<int>());
      // marks_obtained is Decimal(6,2) -> fractional value preserved verbatim.
      expect(json['marks_obtained'], 18.5);
    });

    test(
        'SyncPayloads.gradeOp coerces a fractional maxMarks to an integer '
        '(no @IsInt poison op) while keeping fractional marks_obtained', () {
      final op = SyncPayloads.gradeOp(
        studentId: 's1',
        subjectId: 'subj-1',
        assessmentId: 'assess-1',
        classSectionId: 'sec-1',
        termId: 'term-1',
        marksObtained: 6.5,
        maxMarks: 7.5,
        tenantId: 'tenant-1',
      );
      // max_marks must be integer-valued so SyncPushGradeDto.@IsInt accepts it.
      expect(op.data['max_marks'], 8);
      expect(_isWholeNumberInt(op.data['max_marks']), isTrue,
          reason: 'max_marks must be an integer for @IsInt, got '
              '${op.data['max_marks']}',);
      // marks_obtained maps to Decimal(6,2) — the fractional mark survives.
      expect(op.data['marks_obtained'], 6.5);
    });

    test('whole-number maxMarks still round-trips unchanged', () {
      final op = SyncPayloads.gradeOp(
        studentId: 's1',
        subjectId: 'subj-1',
        assessmentId: 'assess-1',
        classSectionId: 'sec-1',
        termId: 'term-1',
        marksObtained: 80,
        maxMarks: 100,
        tenantId: 'tenant-1',
      );
      expect(op.data['max_marks'], 100);
      expect(_isWholeNumberInt(op.data['max_marks']), isTrue);
    });
  });
}
