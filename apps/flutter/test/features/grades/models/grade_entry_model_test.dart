import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry_model.dart';

void main() {
  // ---------------------------------------------------------------------------
  // AssessmentInfo
  // ---------------------------------------------------------------------------
  group('AssessmentInfo', () {
    test('fromJson parses all fields', () {
      final json = {
        'id': 'assess-1',
        'name': 'Mid-Term Exam',
        'max_marks': 100.0,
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

    test('fromJson defaults maxMarks to 100 when absent', () {
      final json = {'id': 'assess-2', 'name': 'Quiz'};
      final info = AssessmentInfo.fromJson(json);
      expect(info.maxMarks, 100.0);
    });

    test('fromJson defaults id and name to empty string when absent', () {
      final json = <String, dynamic>{};
      final info = AssessmentInfo.fromJson(json);
      expect(info.id, '');
      expect(info.name, '');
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
      // ignore: unnecessary_type_check
      const info = AssessmentInfo(id: 'a', name: 'T', maxMarks: 100);
      expect(info is Assessment, isTrue);
    });
  });

  // ---------------------------------------------------------------------------
  // GradeEntryModel.calculateLetterGrade
  // ---------------------------------------------------------------------------
  group('GradeEntryModel.calculateLetterGrade', () {
    test('returns A for 90% and above', () {
      expect(GradeEntryModel.calculateLetterGrade(90, 100), 'A');
      expect(GradeEntryModel.calculateLetterGrade(100, 100), 'A');
      expect(GradeEntryModel.calculateLetterGrade(45, 50), 'A'); // 90%
    });

    test('returns B for 80–89%', () {
      expect(GradeEntryModel.calculateLetterGrade(80, 100), 'B');
      expect(GradeEntryModel.calculateLetterGrade(89, 100), 'B');
    });

    test('returns C for 70–79%', () {
      expect(GradeEntryModel.calculateLetterGrade(70, 100), 'C');
      expect(GradeEntryModel.calculateLetterGrade(79, 100), 'C');
    });

    test('returns D for 60–69%', () {
      expect(GradeEntryModel.calculateLetterGrade(60, 100), 'D');
      expect(GradeEntryModel.calculateLetterGrade(69, 100), 'D');
    });

    test('returns E for 50–59%', () {
      expect(GradeEntryModel.calculateLetterGrade(50, 100), 'E');
      expect(GradeEntryModel.calculateLetterGrade(59, 100), 'E');
    });

    test('returns F for below 50%', () {
      expect(GradeEntryModel.calculateLetterGrade(49, 100), 'F');
      expect(GradeEntryModel.calculateLetterGrade(0, 100), 'F');
    });

    test('returns F when maxMarks is zero', () {
      expect(GradeEntryModel.calculateLetterGrade(50, 0), 'F');
    });
  });

  // ---------------------------------------------------------------------------
  // GradeEntryModel constructor and field defaults
  // ---------------------------------------------------------------------------
  group('GradeEntryModel constructor', () {
    test('required fields are set correctly', () {
      final entry = GradeEntryModel(
        studentId: 'stu-1',
        studentName: 'Alice Mwangi',
        maxMarks: 100,
      );
      expect(entry.studentId, 'stu-1');
      expect(entry.studentName, 'Alice Mwangi');
      expect(entry.maxMarks, 100.0);
    });

    test('optional fields default to null or empty', () {
      final entry = GradeEntryModel(
        studentId: 'stu-2',
        studentName: 'Bob',
        maxMarks: 50,
      );
      expect(entry.admissionNumber, '');
      expect(entry.marksObtained, isNull);
      expect(entry.letterGrade, isNull);
      expect(entry.remarks, isNull);
    });

    test('can construct with all optional fields', () {
      final entry = GradeEntryModel(
        studentId: 'stu-3',
        studentName: 'Carol',
        admissionNumber: 'ADM-001',
        marksObtained: 75,
        maxMarks: 100,
        letterGrade: 'C',
        remarks: 'Good progress',
      );
      expect(entry.admissionNumber, 'ADM-001');
      expect(entry.marksObtained, 75.0);
      expect(entry.letterGrade, 'C');
      expect(entry.remarks, 'Good progress');
    });
  });

  // ---------------------------------------------------------------------------
  // GradeEntryModel.fromJson
  // ---------------------------------------------------------------------------
  group('GradeEntryModel.fromJson', () {
    test('parses student_id and student_name', () {
      final json = {
        'student_id': 'stu-4',
        'student_name': 'Dan Otieno',
        'marks_obtained': 80.0,
      };
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.studentId, 'stu-4');
      expect(entry.studentName, 'Dan Otieno');
    });

    test('falls back to id key when student_id absent', () {
      final json = {'id': 'stu-5', 'name': 'Eve'};
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.studentId, 'stu-5');
    });

    test('builds name from first_name + last_name when student_name absent', () {
      final json = {
        'student_id': 'stu-6',
        'first_name': 'Frank',
        'last_name': 'Kamau',
      };
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.studentName, 'Frank Kamau');
    });

    test('auto-calculates letterGrade when marks present but grade absent', () {
      final json = {
        'student_id': 'stu-7',
        'student_name': 'Grace',
        'marks_obtained': 85,
      };
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.letterGrade, 'B');
    });

    test('uses provided letter_grade when both marks and grade present', () {
      final json = {
        'student_id': 'stu-8',
        'student_name': 'Henry',
        'marks_obtained': 85,
        'letter_grade': 'A+',
      };
      final entry = GradeEntryModel.fromJson(json, maxMarks: 100);
      expect(entry.letterGrade, 'A+');
    });

    test('parses admissionNumber from both key variants', () {
      final json1 = {
        'student_id': 's',
        'student_name': 'X',
        'admission_number': 'ADM-100',
      };
      expect(GradeEntryModel.fromJson(json1, maxMarks: 100).admissionNumber, 'ADM-100');

      final json2 = {
        'student_id': 's',
        'student_name': 'X',
        'admissionNumber': 'ADM-200',
      };
      expect(GradeEntryModel.fromJson(json2, maxMarks: 100).admissionNumber, 'ADM-200');
    });
  });

  // ---------------------------------------------------------------------------
  // GradeEntryModel.toJson
  // ---------------------------------------------------------------------------
  group('GradeEntryModel.toJson', () {
    test('produces correct shape', () {
      final entry = GradeEntryModel(
        studentId: 'stu-10',
        studentName: 'Iris',
        maxMarks: 50,
        marksObtained: 40,
        letterGrade: 'B',
        remarks: 'Well done',
      );
      final json = entry.toJson();
      expect(json['student_id'], 'stu-10');
      expect(json['marks_obtained'], 40.0);
      expect(json['max_marks'], 50.0);
      expect(json['letter_grade'], 'B');
      expect(json['remarks'], 'Well done');
    });

    test('toJson includes null marks when not set', () {
      final entry = GradeEntryModel(
        studentId: 'stu-11',
        studentName: 'James',
        maxMarks: 100,
      );
      final json = entry.toJson();
      expect(json['marks_obtained'], isNull);
      expect(json['letter_grade'], isNull);
    });
  });

  // ---------------------------------------------------------------------------
  // GradeEntryModel.copyWith
  // ---------------------------------------------------------------------------
  group('GradeEntryModel.copyWith', () {
    test('returns new instance with updated field', () {
      final original = GradeEntryModel(
        studentId: 'stu-12',
        studentName: 'Karen',
        maxMarks: 100,
      );
      final copy = original.copyWith(studentName: 'Karen Wanjiku');
      expect(copy.studentId, 'stu-12');
      expect(copy.studentName, 'Karen Wanjiku');
    });

    test('does not mutate original', () {
      final original = GradeEntryModel(
        studentId: 'stu-13',
        studentName: 'Leo',
        maxMarks: 100,
        marksObtained: 70,
        letterGrade: 'C',
      );
      original.copyWith(marksObtained: 90, letterGrade: 'A');
      expect(original.marksObtained, 70.0);
      expect(original.letterGrade, 'C');
    });
  });

  // ---------------------------------------------------------------------------
  // GradeEntry typedef
  // ---------------------------------------------------------------------------
  group('GradeEntry typedef', () {
    test('GradeEntry resolves to GradeEntryModel', () {
      final entry = GradeEntry(
        studentId: 'stu-99',
        studentName: 'Typedef Test',
        maxMarks: 100,
      );
      // ignore: unnecessary_type_check
      expect(entry is GradeEntryModel, isTrue);
    });
  });
}
