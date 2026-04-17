import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/models/grade_entry_model.dart';

void main() {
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
}
