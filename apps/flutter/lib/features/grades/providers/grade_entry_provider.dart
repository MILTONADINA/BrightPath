import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_service.dart';
import '../../../core/auth/auth_service.dart';
import '../models/grade_entry.dart';
import 'grade_entry_state.dart';
import 'grade_save_service.dart';

// Re-export the state class so existing imports of grade_entry_provider.dart
// still resolve `GradeEntryState`.
export 'grade_entry_state.dart' show GradeEntryState;

class GradeEntryNotifier extends Notifier<GradeEntryState> {
  late ApiClient _api;
  late SyncQueueManager _syncQueue;
  late bool _isOnline;
  late String? _tenantId;

  @override
  GradeEntryState build() {
    _api = ref.read(apiClientProvider);
    _syncQueue = ref.read(syncQueueProvider);
    _isOnline = ref.read(isOnlineProvider);
    _tenantId = ref.read(authProvider).tenantId;
    return const GradeEntryState();
  }

  /// Load assessments for a given class.
  Future<void> loadAssessments(String classId) async {
    state = state.copyWith(
      isLoadingAssessments: true,
      error: null,
      selectedClassId: classId,
    );
    try {
      final response = await _api.get<dynamic>(
        '/grades/assessments',
        queryParameters: {'class_id': classId},
      );
      final data = response.data;
      final list = data is List
          ? data
          : (data is Map && data['data'] is List
              ? data['data'] as List
              : <dynamic>[]);
      final assessments = list
          .map((e) => AssessmentInfo.fromJson(e as Map<String, dynamic>))
          .toList();
      state = state.copyWith(
        assessments: assessments,
        isLoadingAssessments: false,
      );
    } catch (e) {
      state = state.copyWith(
        isLoadingAssessments: false,
        error: 'Failed to load assessments',
      );
    }
  }

  /// Load enrolled students for a class and prepare grade entry rows.
  Future<void> loadStudents(String classId, double maxMarks) async {
    state = state.copyWith(isLoadingStudents: true, error: null);
    try {
      // Roster comes from the real students list filtered by class. The
      // backend has no /classes/:id/students route; GET /students supports a
      // `class_id` filter and returns a {data:[...]} envelope of flat student
      // records that GradeEntryModel.fromJson parses directly.
      final response = await _api.get<dynamic>(
        '/students',
        queryParameters: {'class_id': classId},
      );
      final data = response.data;
      final list = data is List
          ? data
          : (data is Map && data['data'] is List
              ? data['data'] as List
              : <dynamic>[]);
      final entries = list
          .map((e) => GradeEntryModel.fromJson(e as Map<String, dynamic>,
              maxMarks: maxMarks,),)
          .toList();
      state = state.copyWith(entries: entries, isLoadingStudents: false);
    } catch (e) {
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
      classId: state.selectedClassId!,
      tenantId: _tenantId,
      filledEntries: filledEntries,
      subjectId: assessment?.subjectId,
      classSectionId: assessment?.classSectionId,
      termId: assessment?.termId,
    );

    final service = GradeSaveService.withDeps(
      apiPost: (path, body) async => _api.post<dynamic>(path, data: body),
      isOnline: () => _isOnline,
      enqueueSync: (op) => _syncQueue.enqueue(op),
      tenantIdProvider: () => _tenantId,
    );

    final result = await service.save(payload);
    if (!result.success) {
      state = state.copyWith(isSaving: false, error: 'Failed to save grades');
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

/// Classes provider reused from attendance -- teacher's assigned classes.
final gradeClassesProvider =
    FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final api = ref.read(apiClientProvider);
  final response = await api.get<dynamic>('/classes');
  final data = response.data;
  if (data is List) return data.cast<Map<String, dynamic>>();
  if (data is Map && data['data'] is List) {
    return (data['data'] as List).cast<Map<String, dynamic>>();
  }
  return [];
});
