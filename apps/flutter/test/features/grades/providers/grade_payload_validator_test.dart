// F0022 REGRESSION: a valid configured grade label passed Flutter validation
// but is rejected by the canonical grade DTOs.
//
// GradeScaleBandDto / GradeScaleItemDto allow a 20-character band label, so an
// administrator can legitimately configure `Distinction`. GradeScaleBand
// accepts any non-empty label, GradeSaveService.buildPayload sends it verbatim
// as an explicit `letter_grade`, and the backend trusts that value rather than
// recomputing it — but CreateGradeDto and SyncPushGradeDto are both
// @MaxLength(5) (grades.letter_grade is @db.VarChar(5)).
//
// validateGradeSavePayload — the preflight that exists precisely so a payload
// that cannot satisfy either write contract is caught before it is sent OR
// enqueued — only checked FK ids and marks. So the row went out anyway: an
// opaque 400 online, and offline a sync op that 400s on every replay until it
// dead-letters and the marks are lost with no visible cause.

import 'package:brightpath/features/grades/providers/grade_payload_validator.dart';
import 'package:flutter_test/flutter_test.dart';

const _student = '11111111-1111-4111-8111-111111111111';
const _subject = '22222222-2222-4222-8222-222222222222';
const _term = '33333333-3333-4333-8333-333333333333';
const _assessment = '44444444-4444-4444-8444-444444444444';
const _section = '55555555-5555-4555-8555-555555555555';

Map<String, dynamic> _payload({
  Object? letterGrade = _absent,
  String studentId = _student,
}) =>
    {
      'assessment_id': _assessment,
      'subject_id': _subject,
      'term_id': _term,
      'tenant_id': '66666666-6666-4666-8666-666666666666',
      'grades': [
        {
          'student_id': studentId,
          'class_section_id': _section,
          'marks_obtained': 95,
          'max_marks': 100,
          if (!identical(letterGrade, _absent)) 'letter_grade': letterGrade,
        },
      ],
    };

/// Sentinel so "no letter_grade key at all" is distinguishable from an
/// explicit null one.
const _absent = Object();

void main() {
  group('letter_grade is held to the grade-write contract', () {
    test('a legal 11-character configured band label is rejected up front', () {
      final error = validateGradeSavePayload(
        _payload(letterGrade: 'Distinction'),
      );

      expect(error, isNotNull);
      expect(
        error,
        contains('Distinction'),
        reason: 'the message must name the band the administrator must fix',
      );
      expect(
        error,
        contains('grading scale'),
        reason: 'the teacher cannot fix this — it must point at the scale',
      );
    });

    test('a 6-character label — one over the cap — is rejected', () {
      expect(
          validateGradeSavePayload(_payload(letterGrade: 'ABCDEF')), isNotNull,);
    });

    test('the rejection covers a later row, not just the first', () {
      final payload = _payload(letterGrade: 'A');
      (payload['grades'] as List).add({
        'student_id': '77777777-7777-4777-8777-777777777777',
        'class_section_id': _section,
        'marks_obtained': 88,
        'max_marks': 100,
        'letter_grade': 'Merit+',
      });

      expect((payload['grades'] as List), hasLength(2));
      expect(validateGradeSavePayload(payload), contains('Merit+'));
    });

    test('PRESERVATION: a 5-character label — exactly at the cap — passes', () {
      expect(
        validateGradeSavePayload(_payload(letterGrade: 'Distn')),
        isNull,
        reason: 'the DTO accepts 5 characters, so the app must too',
      );
    });

    test('PRESERVATION: an ordinary short label passes', () {
      expect(validateGradeSavePayload(_payload(letterGrade: 'B+')), isNull);
    });

    test('PRESERVATION: an explicit null letter_grade passes', () {
      // A tenant with no active band produces no letter grade; that is a
      // legitimate save, not an error.
      expect(validateGradeSavePayload(_payload(letterGrade: null)), isNull);
    });

    test('PRESERVATION: a row carrying no letter_grade key at all passes', () {
      expect(validateGradeSavePayload(_payload()), isNull);
    });
  });

  group('PRESERVATION: the pre-existing contract checks still hold', () {
    test('an empty grades list is not an error', () {
      expect(
        validateGradeSavePayload({'grades': <dynamic>[], 'subject_id': ''}),
        isNull,
      );
    });

    test('a non-UUID student id is still rejected', () {
      expect(
        validateGradeSavePayload(_payload(studentId: 'not-a-uuid')),
        contains('invalid student'),
      );
    });

    test('a missing subject id is still rejected', () {
      final payload = _payload(letterGrade: 'A')..['subject_id'] = '';
      expect(validateGradeSavePayload(payload), contains('subject or term'));
    });

    test('a fully valid payload passes end to end', () {
      expect(validateGradeSavePayload(_payload(letterGrade: 'A')), isNull);
    });
  });
}
