import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry_model.dart';

void main() {
  group('AssessmentInfo', () {
    test('fromJson parses all fields', () {
      final json = {
        'id': 'assess-1',
        'name': 'Mid-Term Exam',
        'max_marks': 100,
        'type': 'exam',
        'subject_name': 'Mathematics',
      };
      final info = AssessmentInfo.fromJson(json);
      expect(info.id, 'assess-1');
      expect(info.name, 'Mid-Term Exam');
      expect(info.maxMarks, 100.0);
      expect(info.type, 'exam');
      expect(info.subjectName, 'Mathematics');
    });

    test('fromJson rejects missing maxMarks instead of inventing 100', () {
      final json = {'id': 'assess-2', 'name': 'Quiz'};
      expect(() => AssessmentInfo.fromJson(json), throwsFormatException);
    });

    test('fromJson rejects missing id and name', () {
      expect(
        () => AssessmentInfo.fromJson({'name': 'Quiz', 'max_marks': 20}),
        throwsFormatException,
      );
      expect(
        () => AssessmentInfo.fromJson({'id': 'a1', 'max_marks': 20}),
        throwsFormatException,
      );
    });

    test('fromJson sets optional type and subjectName null when absent', () {
      final json = {'id': 'assess-3', 'name': 'Test', 'max_marks': 50};
      final info = AssessmentInfo.fromJson(json);
      expect(info.type, isNull);
      expect(info.subjectName, isNull);
    });

    test('toJson produces correct map', () {
      const info = AssessmentInfo(
        id: 'assess-4',
        name: 'Final',
        maxMarks: 200,
        type: 'assignment',
        subjectName: 'Science',
      );
      final json = info.toJson();
      expect(json['id'], 'assess-4');
      expect(json['name'], 'Final');
      expect(json['max_marks'], 200.0);
      expect(json['type'], 'assignment');
      expect(json['subject_name'], 'Science');
    });

    test('copyWith updates single field while preserving others', () {
      const info = AssessmentInfo(
        id: 'assess-5',
        name: 'Original',
        maxMarks: 100,
        type: 'quiz',
        subjectName: 'English',
      );
      final updated = info.copyWith(name: 'Updated');
      expect(updated.id, 'assess-5');
      expect(updated.name, 'Updated');
      expect(updated.maxMarks, 100.0);
      expect(updated.type, 'quiz');
      expect(updated.subjectName, 'English');
    });

    test('copyWith can update maxMarks', () {
      const info = AssessmentInfo(id: 'a', name: 'T', maxMarks: 50);
      final updated = info.copyWith(maxMarks: 75);
      expect(updated.maxMarks, 75.0);
    });

    test('Assessment typedef resolves to AssessmentInfo', () {
      // The Assessment typedef must resolve to AssessmentInfo so existing
      // call sites keep compiling. The static type-check (`is Assessment`)
      // is intentionally redundant here — the test asserts the typedef
      // doesn't drift to a different class without breaking the build.
      const info = AssessmentInfo(id: 'a', name: 'T', maxMarks: 100);
      // ignore: unnecessary_type_check
      expect(info is Assessment, isTrue);
    });
  });
}
