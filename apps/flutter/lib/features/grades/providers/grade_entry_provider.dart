import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';
import '../../../core/api/api_client.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_service.dart';
import '../../../core/auth/auth_service.dart';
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

class GradeEntryNotifier extends StateNotifier<GradeEntryState> {
  final ApiClient _api;
  final SyncQueueManager _syncQueue;
  final bool _isOnline;
  final String? _tenantId;

  GradeEntryNotifier({
    required ApiClient api,
    required SyncQueueManager syncQueue,
    required bool isOnline,
    required String? tenantId,
  })  : _api = api,
        _syncQueue = syncQueue,
        _isOnline = isOnline,
        _tenantId = tenantId,
        super(const GradeEntryState());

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
              : []);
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
      final response = await _api.get<dynamic>('/classes/$classId/students');
      final data = response.data;
      final list = data is List
          ? data
          : (data is Map && data['data'] is List
              ? data['data'] as List
              : []);
      final entries = list
          .map((e) => GradeEntryModel.fromJson(e as Map<String, dynamic>,
              maxMarks: maxMarks))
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
  /// If offline, queues via SyncQueueManager.
  Future<bool> saveGrades() async {
    if (state.selectedAssessmentId == null || state.selectedClassId == null) {
      return false;
    }

    // Only save entries that have marks
    final filledEntries =
        state.entries.where((e) => e.marksObtained != null).toList();
    if (filledEntries.isEmpty) return false;

    state = state.copyWith(isSaving: true, error: null, savedOffline: false);

    final payload = {
      'assessment_id': state.selectedAssessmentId,
      'class_id': state.selectedClassId,
      'tenant_id': _tenantId,
      'grades': filledEntries.map((e) => e.toJson()).toList(),
    };

    if (_isOnline) {
      try {
        await _api.post<dynamic>('/grades/bulk-upsert', data: payload);
        state = state.copyWith(isSaving: false);
        return true;
      } catch (e) {
        // Online save failed -- fall through to offline queue
        return await _queueOffline(payload);
      }
    } else {
      return await _queueOffline(payload);
    }
  }

  Future<bool> _queueOffline(Map<String, dynamic> payload) async {
    try {
      await _syncQueue.enqueue(SyncOperation(
        id: const Uuid().v4(),
        type: SyncOperationType.create,
        table: 'grades',
        entityId: payload['assessmentId'] as String? ?? const Uuid().v4(),
        data: payload,
        tenantId: _tenantId ?? '',
      ));
      state = state.copyWith(isSaving: false, savedOffline: true);
      return true;
    } catch (e) {
      state = state.copyWith(
        isSaving: false,
        error: 'Failed to save grades',
      );
      return false;
    }
  }
}

/// Provider for grade entry state.
final gradeEntryProvider =
    StateNotifierProvider.autoDispose<GradeEntryNotifier, GradeEntryState>(
        (ref) {
  final api = ref.read(apiClientProvider);
  final syncQueue = ref.read(syncQueueProvider);
  final isOnline = ref.read(isOnlineProvider);
  final tenantId = ref.read(authProvider).tenantId;
  return GradeEntryNotifier(
    api: api,
    syncQueue: syncQueue,
    isOnline: isOnline,
    tenantId: tenantId,
  );
});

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
