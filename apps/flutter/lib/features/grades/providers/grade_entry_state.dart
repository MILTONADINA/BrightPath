import '../models/grade_entry.dart';
import '../models/grade_scale.dart';

/// State for the grade entry workflow.
class GradeEntryState {
  final List<AssessmentInfo> assessments;
  final List<GradeEntryModel> entries;
  final bool isLoadingAssessments;
  final bool isLoadingStudents;
  final bool isSaving;
  final String? error;
  final String? selectedClassId;
  final String? selectedAssessmentId;
  final bool savedOffline;
  final Set<String> dirtyStudentIds;

  /// The tenant's configured grading scale, or null until `GET /grading/scale`
  /// has answered. Null means UNKNOWN, never "use the global A-F ladder": the
  /// save path fail-closes on null (re-fetch, else refuse) precisely so a
  /// school's grades are never labelled by a ladder it did not configure.
  final List<GradeScaleBand>? gradeScale;

  const GradeEntryState({
    this.assessments = const [],
    this.entries = const [],
    this.isLoadingAssessments = false,
    this.isLoadingStudents = false,
    this.isSaving = false,
    this.error,
    this.selectedClassId,
    this.selectedAssessmentId,
    this.savedOffline = false,
    this.dirtyStudentIds = const {},
    this.gradeScale,
  });

  GradeEntryState copyWith({
    List<AssessmentInfo>? assessments,
    List<GradeEntryModel>? entries,
    bool? isLoadingAssessments,
    bool? isLoadingStudents,
    bool? isSaving,
    String? error,
    String? selectedClassId,
    String? selectedAssessmentId,
    bool? savedOffline,
    Set<String>? dirtyStudentIds,
    List<GradeScaleBand>? gradeScale,
    bool clearGradeScale = false,
  }) =>
      GradeEntryState(
        assessments: assessments ?? this.assessments,
        entries: entries ?? this.entries,
        isLoadingAssessments: isLoadingAssessments ?? this.isLoadingAssessments,
        isLoadingStudents: isLoadingStudents ?? this.isLoadingStudents,
        isSaving: isSaving ?? this.isSaving,
        error: error,
        selectedClassId: selectedClassId ?? this.selectedClassId,
        selectedAssessmentId: selectedAssessmentId ?? this.selectedAssessmentId,
        savedOffline: savedOffline ?? this.savedOffline,
        dirtyStudentIds: dirtyStudentIds ??
            (entries != null ? const {} : this.dirtyStudentIds),
        gradeScale: clearGradeScale ? null : (gradeScale ?? this.gradeScale),
      );

  /// The currently selected assessment, if any.
  AssessmentInfo? get selectedAssessment {
    if (selectedAssessmentId == null) return null;
    try {
      return assessments.firstWhere((a) => a.id == selectedAssessmentId);
    } catch (_) {
      return null;
    }
  }

  /// Count of entries that have marks entered.
  int get filledCount => entries.where((e) => e.marksObtained != null).length;
}
