/// Grade entry models for teacher grade input workflow.
library;

// The enriched list route nests the Prisma relation while detail responses
// may flatten it. Supporting both prevents the picker from silently dropping
// the subject label that disambiguates otherwise identical assessment names.
String? _assessmentSubjectName(Map<String, dynamic> json) {
  final flatName = json['subject_name'] as String?;
  if (flatName != null) return flatName;
  final subjects = json['subjects'];
  return subjects is Map ? subjects['name'] as String? : null;
}

class AssessmentInfo {
  final String id;
  final String name;
  final double maxMarks;
  final String? subjectName;
  final String? type; // e.g. 'exam', 'quiz', 'assignment', 'test'

  // FK ids required to build single-record offline grade sync ops
  // (SyncPushGradeDto). The /grades/assessments/list response carries these.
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
        // R14-08: assessments.max_marks is a Prisma `Int` column; round any
        // stray fractional value so the in-memory model can never carry a max
        // the integer grade-write DTOs would reject.
        maxMarks: ((json['max_marks'] as num?)?.round() ?? 100).toDouble(),
        type: json['type'] as String?,
        subjectName: _assessmentSubjectName(json),
        subjectId: json['subject_id'] as String?,
        classSectionId: json['class_section_id'] as String?,
        termId: json['term_id'] as String?,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        // R14-08: serialize the `Int` schema column as an integer so a grade
        // payload built from this model never carries a fractional max_marks
        // that the @IsInt() grade-write DTOs would 400.
        'max_marks': maxMarks.round(),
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
        // marks_obtained → grades.marks_obtained is Decimal(6,2): keep fractional.
        'marks_obtained': marksObtained,
        // R14-08: grades.max_marks is a Prisma `Int` column and the online
        // (CreateGradeDto) + offline (SyncPushGradeDto) writes both enforce
        // @IsInt(). Emit an integer so this entry can never seed a fractional
        // max into a grade write that 400s (online) or becomes a silent-loss
        // poison op on offline replay.
        'max_marks': maxMarks.round(),
        'letter_grade': letterGrade,
        'remarks': remarks,
      };

  factory GradeEntryModel.fromJson(
    Map<String, dynamic> json, {
    double maxMarks = 100,
  }) {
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
      entry.letterGrade = GradeEntryModel.calculateLetterGrade(marks, maxMarks);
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
