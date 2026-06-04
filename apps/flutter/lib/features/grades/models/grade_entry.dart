/// Grade entry models for teacher grade input workflow.
library;

class AssessmentInfo {
  final String id;
  final String name;
  final double maxMarks;
  final String? subjectName;
  final String? type; // e.g. 'exam', 'quiz', 'assignment', 'test'

  // FK ids required to build single-record offline grade sync ops
  // (SyncPushGradeDto). The /grades/assessments response carries these.
  final String? subjectId;
  final String? classSectionId;
  final String? termId;

  const AssessmentInfo({
    required this.id,
    required this.name,
    required this.maxMarks,
    this.subjectName,
    this.type,
    this.subjectId,
    this.classSectionId,
    this.termId,
  });

  factory AssessmentInfo.fromJson(Map<String, dynamic> json) => AssessmentInfo(
        id: json['id'] as String? ?? '',
        name: json['name'] as String? ?? '',
        maxMarks: (json['max_marks'] as num?)?.toDouble() ?? 100,
        type: json['type'] as String?,
        subjectName: json['subject_name'] as String?,
        subjectId: json['subject_id'] as String?,
        classSectionId: json['class_section_id'] as String?,
        termId: json['term_id'] as String?,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'max_marks': maxMarks,
        'type': type,
        'subject_name': subjectName,
        'subject_id': subjectId,
        'class_section_id': classSectionId,
        'term_id': termId,
      };

  AssessmentInfo copyWith({
    String? id,
    String? name,
    double? maxMarks,
    String? subjectName,
    String? type,
    String? subjectId,
    String? classSectionId,
    String? termId,
  }) =>
      AssessmentInfo(
        id: id ?? this.id,
        name: name ?? this.name,
        maxMarks: maxMarks ?? this.maxMarks,
        subjectName: subjectName ?? this.subjectName,
        type: type ?? this.type,
        subjectId: subjectId ?? this.subjectId,
        classSectionId: classSectionId ?? this.classSectionId,
        termId: termId ?? this.termId,
      );
}

/// Kept as a typedef for backward compatibility with existing code.
typedef Assessment = AssessmentInfo;

class GradeEntryModel {
  final String studentId;
  final String studentName;
  final String admissionNumber;
  double? marksObtained;
  String? letterGrade;
  String? remarks;

  /// Max marks from the assessment — stored per-entry so each row can
  /// independently compute its letter grade.
  final double maxMarks;

  GradeEntryModel({
    required this.studentId,
    required this.studentName,
    this.admissionNumber = '',
    this.marksObtained,
    required this.maxMarks,
    this.letterGrade,
    this.remarks,
  });

  /// Auto-calculate letter grade from percentage.
  /// Uses the same scale as grades_screen.dart for consistency.
  static String calculateLetterGrade(double marks, double maxMarks) {
    if (maxMarks <= 0) return 'F';
    final pct = (marks / maxMarks * 100).round();
    if (pct >= 90) return 'A';
    if (pct >= 80) return 'B';
    if (pct >= 70) return 'C';
    if (pct >= 60) return 'D';
    if (pct >= 50) return 'E';
    return 'F';
  }

  /// Update marks and recalculate letter grade.
  void updateMarks(double? marks) {
    marksObtained = marks;
    if (marks != null) {
      letterGrade = calculateLetterGrade(marks, maxMarks);
    } else {
      letterGrade = null;
    }
  }

  Map<String, dynamic> toJson() => {
        'student_id': studentId,
        'marks_obtained': marksObtained,
        'max_marks': maxMarks,
        'letter_grade': letterGrade,
        'remarks': remarks,
      };

  factory GradeEntryModel.fromJson(Map<String, dynamic> json,
      {double maxMarks = 100,}) {
    final marks = (json['marks_obtained'] as num?)?.toDouble();
    final entry = GradeEntryModel(
      studentId: json['student_id'] as String? ?? json['id'] as String? ?? '',
      studentName: json['student_name'] as String? ??
          json['name'] as String? ??
          '${json['first_name'] ?? ''} ${json['last_name'] ?? ''}'.trim(),
      admissionNumber: json['admission_number'] as String? ??
          json['admissionNumber'] as String? ??
          '',
      marksObtained: marks,
      maxMarks: maxMarks,
      letterGrade: json['letter_grade'] as String?,
      remarks: json['remarks'] as String?,
    );
    // Recalculate if marks exist but no letter grade was provided
    if (marks != null && entry.letterGrade == null) {
      entry.letterGrade =
          GradeEntryModel.calculateLetterGrade(marks, maxMarks);
    }
    return entry;
  }

  GradeEntryModel copyWith({
    String? studentId,
    String? studentName,
    String? admissionNumber,
    double? marksObtained,
    double? maxMarks,
    String? letterGrade,
    String? remarks,
  }) =>
      GradeEntryModel(
        studentId: studentId ?? this.studentId,
        studentName: studentName ?? this.studentName,
        admissionNumber: admissionNumber ?? this.admissionNumber,
        marksObtained: marksObtained ?? this.marksObtained,
        maxMarks: maxMarks ?? this.maxMarks,
        letterGrade: letterGrade ?? this.letterGrade,
        remarks: remarks ?? this.remarks,
      );
}

/// Kept as a typedef for backward compatibility with existing code.
typedef GradeEntry = GradeEntryModel;
