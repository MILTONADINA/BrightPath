part of 'grade_entry_provider.dart';

/// Grade-entry reads are split from mutation/save state to keep the notifier
/// below the Flutter god-file cap while preserving its public API for tests.
mixin _GradeEntryLoading on Notifier<GradeEntryState> {
  late ApiClient _api;
  late GradeEntrySnapshotCache? _snapshotCache;
  late GradeScaleCache? _scaleCache;

  /// F-023: studentId → existing server grade row (updated_at + marks) for
  /// the selected assessment, captured at load so an offline edit can carry a
  /// base version for 409 stale-write detection AND the entry rows can show
  /// the marks already recorded server-side.
  Map<String, GradeBaseRow> _baseVersions = const {};
  final Set<String> _unknownCommittedStudentIds = {};
  Map<String, String> _classSectionByStudent = const {};

  /// Monotonic token for in-flight loads. Comparing the SELECTION id after an
  /// await is not sufficient: tap A, B, then A again and the first A request is
  /// indistinguishable from the third, so an older A response resolving last
  /// silently overwrote the newer one's entries and the teacher's edits. Only a
  /// strictly increasing token can tell "this load" from "an older load for the
  /// same id". Shared across both loaders because a newer class load supersedes
  /// an older assessment load too.
  int _loadSeq = 0;

  /// Load assessments for a given class.
  Future<void> loadAssessments(String classId) async {
    final seq = ++_loadSeq;
    _classSectionByStudent = const {};
    state = state.copyWith(
      isLoadingAssessments: true,
      error: null,
      selectedClassId: classId,
    );
    try {
      final scaleFuture = loadGradeScaleOfflineFirst(
        api: _api,
        cache: _scaleCache,
        isOnline: ref.read(isOnlineProvider),
        canWriteCache: () => ref.mounted && _loadSeq == seq,
      );
      final assessmentsFuture = loadGradeAssessmentsOfflineFirst(
        api: _api,
        cache: _snapshotCache,
        classId: classId,
        isOnline: ref.read(isOnlineProvider),
        canWriteCache: () => ref.mounted && _loadSeq == seq,
      );
      // Observe both parallel failures. Awaiting assessments first left a
      // simultaneous authorization error from the scale request unhandled.
      final loaded = await Future.wait<Object?>([
        scaleFuture,
        assessmentsFuture,
      ]);
      final scale = loaded[0] as List<GradeScaleBand>?;
      final assessments = loaded[1] as List<AssessmentInfo>;
      if (!ref.mounted) return;
      // A newer load superseded this one while it was in flight — dropping it
      // keeps class A's assessment list from landing under class B.
      if (_loadSeq != seq) return;
      state = state.copyWith(
        assessments: assessments,
        isLoadingAssessments: false,
        gradeScale: scale,
        clearGradeScale: scale == null,
      );
    } catch (_) {
      if (!ref.mounted) return;
      // Also guarded: a stale FAILURE must not clear the current load's
      // loading state or show an error for a class the user already left.
      if (_loadSeq != seq) return;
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
    final seq = ++_loadSeq;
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
      canWriteCache: () => ref.mounted && _loadSeq == seq,
    );
    if (!ref.mounted) return;
    // R100: the selection commits BEFORE this await, so two quick taps race —
    // A's snapshot could land while the UI showed B, and Save wrote A's marks
    // into B's rows. R101: comparing the selection ID was NOT enough. Tap
    // A, B, A and the first A request looks identical to the third, so an
    // older A response resolving last overwrote the newer entries, the base
    // versions and the teacher's in-progress edits. Compare the monotonic
    // token instead: only the newest load may apply.
    if (_loadSeq != seq) return;
    if (snapshot == null) {
      state = state.copyWith(
        isLoadingStudents: false,
        error: 'Failed to load existing grades',
      );
      return;
    }
    _baseVersions = snapshot.baseVersions;
    _unknownCommittedStudentIds.clear();
    _classSectionByStudent = snapshot.sectionByStudent;
    state = state.copyWith(
      entries: snapshot.entries,
      isLoadingStudents: false,
    );
  }
}
