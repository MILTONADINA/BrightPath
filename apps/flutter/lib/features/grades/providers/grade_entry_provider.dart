import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/api/self_scope.dart' show unwrapList;
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/auth/auth_service.dart';
import '../models/grade_entry.dart';
import 'grade_base_versions.dart';
import 'grade_entry_state.dart';
import 'grade_save_service.dart';
import 'grade_section_resolver.dart';

// Re-export the state class so existing imports of grade_entry_provider.dart
// still resolve `GradeEntryState`.
export 'grade_entry_state.dart' show GradeEntryState;
export 'grade_classes_provider.dart' show gradeClassesProvider;

class GradeEntryNotifier extends Notifier<GradeEntryState> {
  late ApiClient _api;
  late StampedEnqueue _enqueue;
  late String? _tenantId;

  /// F-023: studentId → existing server grade row (updated_at + marks) for
  /// the selected assessment, captured at load so an offline edit can carry a
  /// base version for 409 stale-write detection AND the entry rows can show
  /// the marks already recorded server-side.
  Map<String, GradeBaseRow> _baseVersions = const {};
  Map<String, String> _classSectionByStudent = const {};
  @override
  GradeEntryState build() {
    _api = ref.read(apiClientProvider);
    // F-008: stamp each offline op with the creating user so the drain fences
    // per-user on shared devices.
    _enqueue = ref.read(enqueueSyncProvider);
    _tenantId = ref.read(authProvider).tenantId;
    return const GradeEntryState();
  }

  /// Load assessments for a given class.
  Future<void> loadAssessments(String classId) async {
    _classSectionByStudent = const {};
    state = state.copyWith(
      isLoadingAssessments: true,
      error: null,
      selectedClassId: classId,
    );
    try {
      // The raw catalog omits subject names, making same-named assessments
      // indistinguishable. The relation-enriched list route fixes that, but it
      // cannot accept this classes.id because assessments store a
      // misleading class_section_id that is actually this parent classes.id.
      final response = await _api.get<dynamic>('/grades/assessments/list');
      if (!ref.mounted) return;
      final assessments = unwrapList(response.data)
          .map(AssessmentInfo.fromJson)
          .where((a) => a.parentClassId == null || a.parentClassId == classId)
          .toList();
      state = state.copyWith(
        assessments: assessments,
        isLoadingAssessments: false,
      );
    } catch (e) {
      if (!ref.mounted) return;
      state = state.copyWith(
        isLoadingAssessments: false,
        error: 'Failed to load assessments',
      );
    }
  }

  /// Load enrolled students for a class and prepare grade entry rows.
  Future<void> loadStudents(String classId, double maxMarks) async {
    _classSectionByStudent = const {};
    state = state.copyWith(isLoadingStudents: true, error: null);
    try {
      // Roster comes from the real students list filtered by class. The
      // backend has no /classes/:id/students route; GET /students supports a
      // `class_id` filter and returns a {data:[...]} envelope of flat student
      // records that GradeEntryModel.fromJson parses directly.
      final response = await _api.get<dynamic>(
        '/students',
        // limit=100 (the backend max): the default of 25 silently truncated
        // larger class rosters, so students 26+ could never be graded.
        queryParameters: {'class_id': classId, 'limit': 100},
      );
      if (!ref.mounted) return;
      final roster = unwrapList(response.data);
      _classSectionByStudent = resolveGradeSectionsByStudent(roster, classId);
      final entries = roster
          .map((e) => GradeEntryModel.fromJson(e, maxMarks: maxMarks))
          .toList();
      // Seed rows with the marks already recorded server-side (fetched into
      // _baseVersions before this roster load) — a blank re-open invited
      // unknowing re-entry over existing marks.
      hydrateEntriesWithBaseRows(entries, _baseVersions);
      state = state.copyWith(entries: entries, isLoadingStudents: false);
    } catch (e) {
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
    state = state.copyWith(selectedAssessmentId: assessmentId);
    // F-023: capture existing grades (server updated_at + marks) BEFORE the
    // roster loads, so rows render pre-filled with what is already recorded
    // and offline edits carry a base version for conflict detection.
    final baseVersions = await fetchGradeBaseVersions(_api, assessmentId);
    if (!ref.mounted) return;
    _baseVersions = baseVersions;
    await loadStudents(state.selectedClassId!, assessment.maxMarks);
  }

  /// Update marks for a specific student (auto-calculates letter grade).
  void updateMarks(String studentId, double? marks) {
    final updated = List<GradeEntryModel>.from(state.entries);
    final index = updated.indexWhere((e) => e.studentId == studentId);
    if (index == -1) return;
    updated[index].updateMarks(marks);
    state = state.copyWith(entries: List.unmodifiable(updated));
  }

  /// Update remarks for a specific student.
  void updateRemarks(String studentId, String? remarks) {
    final updated = List<GradeEntryModel>.from(state.entries);
    final index = updated.indexWhere((e) => e.studentId == studentId);
    if (index == -1) return;
    updated[index].remarks = remarks;
    state = state.copyWith(entries: List.unmodifiable(updated));
  }

  /// Save all grade entries via bulk upsert.
  /// If offline, queues via SyncQueueManager. The actual API/queue plumbing
  /// lives in [GradeSaveService] so it is unit-testable without a
  /// ProviderScope; this method handles state transitions only.
  Future<bool> saveGrades() async {
    if (state.selectedAssessmentId == null || state.selectedClassId == null) {
      return false;
    }
    final filledEntries =
        state.entries.where((e) => e.marksObtained != null).toList();
    if (filledEntries.isEmpty) return false;
    state = state.copyWith(isSaving: true, error: null, savedOffline: false);
    final assessment = state.selectedAssessment;
    final payload = GradeSaveService.buildPayload(
      assessmentId: state.selectedAssessmentId!,
      tenantId: _tenantId,
      filledEntries: filledEntries,
      classSectionByStudent: _classSectionByStudent,
      subjectId: assessment?.subjectId,
      termId: assessment?.termId,
    );
    // F-023: tag each grade with the base version loaded for that student so a
    // stale offline replay is rejected (409) instead of overwriting newer marks.
    for (final g in (payload['grades'] as List).cast<Map<String, dynamic>>()) {
      final base = _baseVersions[g['student_id']];
      if (base != null) g['base_updated_at'] = base.updatedAt;
    }

    final service = GradeSaveService.withDeps(
      apiPost: (path, body) async => _api.post<dynamic>(path, data: body),
      // R7-21: read connectivity LIVE at save time (like the sibling save
      // services) — not a frozen build()-time snapshot that misroutes the save.
      isOnline: () => ref.read(isOnlineProvider),
      enqueueSync: _enqueue,
      tenantIdProvider: () => _tenantId,
    );

    final result = await service.save(payload);
    if (!ref.mounted) return result.success;
    if (!result.success) {
      // Surface the service's actionable message (queue-full guidance,
      // missing-FK detail, the backend's rejection) instead of flattening
      // every failure to a generic string.
      state = state.copyWith(
        isSaving: false,
        error: result.errorMessage ?? 'Failed to save grades',
      );
      return false;
    }
    state = state.copyWith(
      isSaving: false,
      savedOffline: result.savedOffline,
    );
    return true;
  }
}

/// Provider for grade entry state.
final gradeEntryProvider =
    NotifierProvider.autoDispose<GradeEntryNotifier, GradeEntryState>(
  GradeEntryNotifier.new,
);
