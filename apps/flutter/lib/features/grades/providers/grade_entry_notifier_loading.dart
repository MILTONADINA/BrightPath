part of 'grade_entry_provider.dart';

/// Grade-entry reads are split from mutation/save state to keep the notifier
/// below the Flutter god-file cap while preserving its public API for tests.
mixin _GradeEntryLoading on Notifier<GradeEntryState> {
  late ApiClient _api;
  late GradeEntrySnapshotCache? _snapshotCache;

  /// F-023: studentId → existing server grade row (updated_at + marks) for
  /// the selected assessment, captured at load so an offline edit can carry a
  /// base version for 409 stale-write detection AND the entry rows can show
  /// the marks already recorded server-side.
  Map<String, GradeBaseRow> _baseVersions = const {};
  Map<String, String> _classSectionByStudent = const {};

  /// Load assessments for a given class.
  Future<void> loadAssessments(String classId) async {
    _classSectionByStudent = const {};
    state = state.copyWith(
      isLoadingAssessments: true,
      error: null,
      selectedClassId: classId,
    );
    try {
      final assessments = await loadGradeAssessmentsOfflineFirst(
        api: _api,
        cache: _snapshotCache,
        classId: classId,
        isOnline: ref.read(isOnlineProvider),
      );
      if (!ref.mounted) return;
      state = state.copyWith(
        assessments: assessments,
        isLoadingAssessments: false,
      );
    } catch (_) {
      if (!ref.mounted) return;
      state = state.copyWith(
        isLoadingAssessments: false,
        error: 'Failed to load assessments',
      );
    }
  }

  /// Load enrolled students for a class and prepare grade entry rows.
  Future<void> loadStudents(
    String classId,
    double maxMarks, {
    String? assessmentTermId,
  }) async {
    _classSectionByStudent = const {};
    state = state.copyWith(isLoadingStudents: true, error: null);
    try {
      final loaded = await prepareCompleteGradeRoster(
        _api,
        classId,
        maxMarks,
        assessmentTermId: assessmentTermId,
        baseRows: _baseVersions,
      );
      if (!ref.mounted) return;
      _classSectionByStudent = loaded.sectionByStudent;
      state = state.copyWith(
        entries: loaded.entries,
        isLoadingStudents: false,
      );
    } catch (_) {
      if (!ref.mounted) return;
      state = state.copyWith(
        isLoadingStudents: false,
        error: 'Failed to load students',
      );
    }
  }

  /// Select an assessment and load its students.
  Future<void> selectAssessment(String assessmentId) async {
    final assessment =
        state.assessments.where((a) => a.id == assessmentId).firstOrNull;
    if (assessment == null || state.selectedClassId == null) return;
    state = state.copyWith(
      selectedAssessmentId: assessmentId,
      entries: const [],
      isLoadingStudents: true,
      error: null,
    );
    // F-023: capture existing grades (server updated_at + marks) BEFORE the
    // roster loads, so rows render pre-filled with what is already recorded
    // and offline edits carry a base version for conflict detection.
    final snapshot = await loadGradeEntrySnapshotOfflineFirst(
      api: _api,
      cache: _snapshotCache,
      classId: state.selectedClassId!,
      assessment: assessment,
      isOnline: ref.read(isOnlineProvider),
    );
    if (!ref.mounted) return;
    if (snapshot == null) {
      state = state.copyWith(
        isLoadingStudents: false,
        error: 'Failed to load existing grades',
      );
      return;
    }
    _baseVersions = snapshot.baseVersions;
    _classSectionByStudent = snapshot.sectionByStudent;
    state = state.copyWith(
      entries: snapshot.entries,
      isLoadingStudents: false,
    );
  }
}
