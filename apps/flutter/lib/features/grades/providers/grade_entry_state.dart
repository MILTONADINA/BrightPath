import '../models/grade_entry.dart';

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
