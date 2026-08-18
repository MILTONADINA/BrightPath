// F0023 REGRESSION: inactive grading bands were still used and persisted as
// active grades.
//
// `GET /grading/scale` returns the stored grade_ranges objects verbatim and
// each carries `is_active` (GradeScaleBandDto / GradeScaleItemDto both declare
// it). GradeScaleBand.fromJson read only `grade` and `min_score`, so a band an
// administrator had switched OFF was indistinguishable from a live one:
// gradeForMarks iterated every band, picked the deactivated one for any mark in
// its range, and GradeSaveService.buildPayload sent that label as an explicit
// `letter_grade` — which the bulk upsert trusts rather than recomputes. The
// student's record then carried a grade the administrator had deactivated.
//
// Fixture labels are deliberately distinct ('OFF' vs 'LIVE') so a band coming
// from the wrong source cannot coincidentally produce the expected value.

import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';
import 'package:flutter_test/flutter_test.dart';

/// The scale exactly as the canonical endpoint serves it: the top band has been
/// deactivated by an administrator, the band below it is live.
List<GradeScaleBand> _scaleWithDeactivatedTopBand() => [
      for (final raw in const [
        {'grade': 'OFF', 'min_score': 90, 'is_active': false},
        {'grade': 'LIVE', 'min_score': 80, 'is_active': true},
        {'grade': 'FAIL', 'min_score': 0, 'is_active': true},
      ])
        GradeScaleBand.fromJson(Map<String, dynamic>.from(raw)),
    ];

void main() {
  group('GradeScaleBand.fromJson carries is_active', () {
    test('an explicitly deactivated band parses as inactive', () {
      final band = GradeScaleBand.fromJson(const {
        'grade': 'OFF',
        'min_score': 90,
        'is_active': false,
      });

      expect(band.grade, 'OFF');
      expect(band.minScore, 90);
      expect(band.isActive, isFalse);
    });

    test('a string "false" flag from stored grade_ranges is inactive too', () {
      final band = GradeScaleBand.fromJson(const {
        'grade': 'OFF',
        'min_score': 90,
        'is_active': 'false',
      });

      expect(band.isActive, isFalse);
    });

    test('PRESERVATION: a band with no is_active key stays active', () {
      // is_active is @IsOptional() in both scale-write DTOs and the single-band
      // upsert defaults it to true, so "absent" must never mean "switched off".
      final band = GradeScaleBand.fromJson(const {
        'grade': 'LIVE',
        'min_score': 80,
      });

      expect(band.isActive, isTrue);
    });

    test('PRESERVATION: an explicitly active band stays active', () {
      final band = GradeScaleBand.fromJson(const {
        'grade': 'LIVE',
        'min_score': 80,
        'is_active': true,
      });

      expect(band.isActive, isTrue);
    });

    test('the offline scale cache round-trips the flag in both directions', () {
      // GradeScaleCache serialises via toJson and rehydrates via fromJson, so a
      // band deactivated online must still be deactivated after a restart.
      final source = _scaleWithDeactivatedTopBand();
      expect(source, isNotEmpty, reason: 'guard against a vacuous round trip');

      final restored = [
        for (final band in source) GradeScaleBand.fromJson(band.toJson()),
      ];

      expect(restored.map((b) => b.grade).toList(), ['OFF', 'LIVE', 'FAIL']);
      expect(restored.map((b) => b.isActive).toList(), [false, true, true]);
    });
  });

  group('gradeForMarks never selects a deactivated band', () {
    test('a mark inside a deactivated band falls to the live band below', () {
      final bands = _scaleWithDeactivatedTopBand();
      expect(bands, isNotEmpty, reason: 'guard against a vacuous scale');

      // 95% sits squarely inside the deactivated OFF band (min 90).
      expect(gradeForMarks(marks: 95, maxMarks: 100, bands: bands), 'LIVE');
    });

    test('the deactivated band is excluded from the below-minimum fallback',
        () {
      // Lowest band deactivated: a mark under every live minimum must not fall
      // back onto the band the administrator switched off.
      final bands = [
        for (final raw in const [
          {'grade': 'LIVE', 'min_score': 80, 'is_active': true},
          {'grade': 'OFF', 'min_score': 0, 'is_active': false},
        ])
          GradeScaleBand.fromJson(Map<String, dynamic>.from(raw)),
      ];

      expect(gradeForMarks(marks: 10, maxMarks: 100, bands: bands), 'LIVE');
    });

    test('a zero max_marks fallback also skips the deactivated band', () {
      final bands = [
        for (final raw in const [
          {'grade': 'LIVE', 'min_score': 80, 'is_active': true},
          {'grade': 'OFF', 'min_score': 0, 'is_active': false},
        ])
          GradeScaleBand.fromJson(Map<String, dynamic>.from(raw)),
      ];

      expect(gradeForMarks(marks: 0, maxMarks: 0, bands: bands), 'LIVE');
    });

    test('a scale with every band deactivated yields no letter grade', () {
      // Structurally distinct from "a band applies": the tenant has configured
      // no usable band, so the mark is recorded with no letter grade rather
      // than one the administrator switched off.
      final bands = [
        for (final raw in const [
          {'grade': 'OFF', 'min_score': 80, 'is_active': false},
          {'grade': 'GONE', 'min_score': 0, 'is_active': false},
        ])
          GradeScaleBand.fromJson(Map<String, dynamic>.from(raw)),
      ];

      expect(gradeForMarks(marks: 95, maxMarks: 100, bands: bands), isNull);
    });

    test('PRESERVATION: an all-active scale grades exactly as before', () {
      final bands = [
        for (final raw in const [
          {'grade': 'TOP', 'min_score': 90},
          {'grade': 'MID', 'min_score': 80},
          {'grade': 'LOW', 'min_score': 0},
        ])
          GradeScaleBand.fromJson(Map<String, dynamic>.from(raw)),
      ];

      expect(gradeForMarks(marks: 95, maxMarks: 100, bands: bands), 'TOP');
      expect(gradeForMarks(marks: 85, maxMarks: 100, bands: bands), 'MID');
      expect(gradeForMarks(marks: 5, maxMarks: 100, bands: bands), 'LOW');
    });

    test('PRESERVATION: the shipped default scale still grades every band', () {
      expect(defaultGradeScaleBands, isNotEmpty);
      expect(
        gradeForMarks(marks: 95, maxMarks: 100, bands: defaultGradeScaleBands),
        'A',
      );
      expect(
        gradeForMarks(marks: 55, maxMarks: 100, bands: defaultGradeScaleBands),
        'E',
      );
    });
  });

  // The entry row a teacher sees is labelled through the same choke point, so
  // the deactivated band never reaches the UI either. (The end-to-end proof
  // that the SENT letter_grade is the live band lives in
  // ../providers/grade_entry_scale_contract_test.dart, which drives the real
  // notifier against a fake API.)
  group('the graded entry row never shows a deactivated label', () {
    test('a mark inside a deactivated band is labelled with the live band', () {
      final entry = GradeEntryModel(
        studentId: 'student-1',
        studentName: 'Ada',
        maxMarks: 100,
      );

      entry.updateMarks(95, scale: _scaleWithDeactivatedTopBand());

      expect(entry.marksObtained, 95);
      expect(entry.letterGrade, 'LIVE');
    });

    test('PRESERVATION: an all-active scale still labels with its top band',
        () {
      final scale = [
        for (final raw in const [
          {'grade': 'TOP', 'min_score': 90, 'is_active': true},
          {'grade': 'LIVE', 'min_score': 80, 'is_active': true},
        ])
          GradeScaleBand.fromJson(Map<String, dynamic>.from(raw)),
      ];
      final entry = GradeEntryModel(
        studentId: 'student-1',
        studentName: 'Ada',
        maxMarks: 100,
      );

      entry.updateMarks(95, scale: scale);

      expect(entry.letterGrade, 'TOP');
    });
  });
}
