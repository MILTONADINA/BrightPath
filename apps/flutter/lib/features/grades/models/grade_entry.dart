/// Grade entry models for teacher grade input workflow.
library;

import 'grade_scale.dart';
import 'assessment_info_contract.dart';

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

  // FK ids required to build grade writes. Despite its wire name,
  // assessments.class_section_id is a parent classes.id, not a section id.
  final String? subjectId;
  final String? parentClassId;
  final String? termId;

  const AssessmentInfo({
    required this.id,
    required this.name,
    required this.maxMarks,
    this.subjectName,
    this.type,
    this.subjectId,
    this.parentClassId,
    this.termId,
  });

  factory AssessmentInfo.fromJson(Map<String, dynamic> json) {
    final required = requireAssessmentFields(json);
    return AssessmentInfo(
      id: required.id,
      name: required.name,
      maxMarks: required.maxMarks.toDouble(),
      type: json['type'] as String?,
      subjectName: _assessmentSubjectName(json),
      subjectId: json['subject_id'] as String?,
      parentClassId: json['class_section_id'] as String?,
      termId: json['term_id'] as String?,
    );
  }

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
        'class_section_id': parentClassId,
        'term_id': termId,
      };

  AssessmentInfo copyWith({
    String? id,
    String? name,
    double? maxMarks,
    String? subjectName,
    String? type,
    String? subjectId,
    String? parentClassId,
    String? termId,
  }) =>
      AssessmentInfo(
        id: id ?? this.id,
        name: name ?? this.name,
        maxMarks: maxMarks ?? this.maxMarks,
        subjectName: subjectName ?? this.subjectName,
        type: type ?? this.type,
        subjectId: subjectId ?? this.subjectId,
        parentClassId: parentClassId ?? this.parentClassId,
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

  /// Max marks from the assessment — stored per-entry for percentage mapping.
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

  /// Default-scale compatibility helper. Grade-entry production code passes
  /// the tenant bands to [updateMarks] and never treats this fallback as tenant
  /// authority.
  static String? calculateLetterGrade(double marks, double maxMarks) =>
      gradeForMarks(
        marks: marks,
        maxMarks: maxMarks,
        bands: defaultGradeScaleBands,
      );

  /// Update marks using the tenant scale fetched from the canonical API.
  ///
  /// [scale] is required and has NO default: an omitted scale silently
  /// relabelled rows with the global A-F ladder, which is not the authority for
  /// a tenant that configures its own bands or labels. Pass `null` only to
  /// leave the letter unset until the real scale is known; pass
  /// [defaultGradeScaleBands] only where the global ladder IS the intent.
  void updateMarks(
    double? marks, {
    required List<GradeScaleBand>? scale,
  }) {
    marksObtained = marks;
    letterGrade = marks == null
        ? null
        : gradeForMarks(marks: marks, maxMarks: maxMarks, bands: scale);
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
