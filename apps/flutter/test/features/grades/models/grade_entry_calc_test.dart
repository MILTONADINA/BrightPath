import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';

void main() {
  group('GradeEntryModel.calculateLetterGrade', () {
    test('90% and above is A', () {
      expect(GradeEntryModel.calculateLetterGrade(90, 100), 'A');
      expect(GradeEntryModel.calculateLetterGrade(95, 100), 'A');
      expect(GradeEntryModel.calculateLetterGrade(100, 100), 'A');
    });

    test('80-89% is B', () {
      expect(GradeEntryModel.calculateLetterGrade(80, 100), 'B');
      expect(GradeEntryModel.calculateLetterGrade(85, 100), 'B');
      expect(GradeEntryModel.calculateLetterGrade(89, 100), 'B');
    });

    test('70-79% is C', () {
      expect(GradeEntryModel.calculateLetterGrade(70, 100), 'C');
      expect(GradeEntryModel.calculateLetterGrade(75, 100), 'C');
      expect(GradeEntryModel.calculateLetterGrade(79, 100), 'C');
    });

    test('60-69% is D', () {
      expect(GradeEntryModel.calculateLetterGrade(60, 100), 'D');
      expect(GradeEntryModel.calculateLetterGrade(65, 100), 'D');
      expect(GradeEntryModel.calculateLetterGrade(69, 100), 'D');
    });

    test('50-59% is E', () {
      expect(GradeEntryModel.calculateLetterGrade(50, 100), 'E');
      expect(GradeEntryModel.calculateLetterGrade(55, 100), 'E');
      expect(GradeEntryModel.calculateLetterGrade(59, 100), 'E');
    });

    test('below 50% is F', () {
      expect(GradeEntryModel.calculateLetterGrade(49, 100), 'F');
      expect(GradeEntryModel.calculateLetterGrade(0, 100), 'F');
      expect(GradeEntryModel.calculateLetterGrade(25, 100), 'F');
    });

    test('works with non-100 maxMarks', () {
      // 45/50 = 90% => A
      expect(GradeEntryModel.calculateLetterGrade(45, 50), 'A');
      // 14/20 = 70% => C
      expect(GradeEntryModel.calculateLetterGrade(14, 20), 'C');
      // 3/10 = 30% => F
      expect(GradeEntryModel.calculateLetterGrade(3, 10), 'F');
    });

    test('returns F when maxMarks is zero', () {
      expect(GradeEntryModel.calculateLetterGrade(50, 0), 'F');
    });

    test('returns F when maxMarks is negative', () {
      expect(GradeEntryModel.calculateLetterGrade(50, -10), 'F');
    });
  });

  group('AssessmentInfo', () {
    test('fromJson parses all fields correctly', () {
      final json = {
        'id': 'a-1',
        'name': 'Mid-Term Mathematics',
        'max_marks': 75,
        'type': 'exam',
        'subject_name': 'Mathematics',
      };

      final assessment = AssessmentInfo.fromJson(json);

      expect(assessment.id, 'a-1');
      expect(assessment.name, 'Mid-Term Mathematics');
      expect(assessment.maxMarks, 75);
      expect(assessment.type, 'exam');
      expect(assessment.subjectName, 'Mathematics');
    });

    test('fromJson uses defaults for missing fields', () {
      final json = <String, dynamic>{};

      final assessment = AssessmentInfo.fromJson(json);

      expect(assessment.id, '');
      expect(assessment.name, '');
      expect(assessment.maxMarks, 100);
      expect(assessment.type, isNull);
      expect(assessment.subjectName, isNull);
    });

    test('toJson serializes correctly', () {
      const assessment = AssessmentInfo(
        id: 'a-2',
        name: 'Quiz 1',
        maxMarks: 20,
        type: 'quiz',
        subjectName: 'Science',
      );

      final json = assessment.toJson();

      expect(json['id'], 'a-2');
      expect(json['name'], 'Quiz 1');
      expect(json['max_marks'], 20);
      expect(json['type'], 'quiz');
      expect(json['subject_name'], 'Science');
    });

    test('copyWith works correctly', () {
      const assessment = AssessmentInfo(
        id: 'a-1',
        name: 'Original',
        maxMarks: 100,
      );

      final updated = assessment.copyWith(name: 'Updated', maxMarks: 50);

      expect(updated.id, 'a-1');
      expect(updated.name, 'Updated');
      expect(updated.maxMarks, 50);
    });
  });
}
