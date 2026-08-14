import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/auth/auth_service.dart';
import '../data/grade_entry_snapshot_cache.dart';
import '../models/grade_entry.dart';
import 'grade_base_versions.dart';
import 'grade_entry_snapshot_loader.dart';
import 'grade_entry_state.dart';
import 'grade_generated_api.dart';
import 'grade_roster_loader.dart';
import 'grade_save_service.dart';
import 'grade_versioned_online_save.dart';

// Re-export the state class so existing imports of grade_entry_provider.dart
// still resolve `GradeEntryState`.
export 'grade_entry_state.dart' show GradeEntryState;
export 'grade_classes_provider.dart' show gradeClassesProvider;

part 'grade_entry_notifier_loading.dart';

class GradeEntryNotifier extends Notifier<GradeEntryState>
    with _GradeEntryLoading {
  late StampedEnqueueBatch _enqueue;
  late String? _tenantId;
  @override
  GradeEntryState build() {
    _api = ref.read(apiClientProvider);
    // F-008: stamp each offline op with the creating user so the drain fences
    // per-user on shared devices.
    _enqueue = ref.read(enqueueSyncBatchProvider);
    _tenantId = ref.watch(authProvider).tenantId;
    _snapshotCache = ref.watch(gradeEntrySnapshotCacheProvider);
    return const GradeEntryState();
  }

  /// Update marks for a specific student (auto-calculates letter grade).
  void updateMarks(String studentId, double? marks) {
    final updated = List<GradeEntryModel>.from(state.entries);
    final index = updated.indexWhere((e) => e.studentId == studentId);
    if (index == -1) return;
    updated[index].updateMarks(marks);
    state = state.copyWith(
      entries: List.unmodifiable(updated),
      dirtyStudentIds: {...state.dirtyStudentIds, studentId},
    );
  }

  /// Update remarks for a specific student.
  void updateRemarks(String studentId, String? remarks) {
    final updated = List<GradeEntryModel>.from(state.entries);
    final index = updated.indexWhere((e) => e.studentId == studentId);
    if (index == -1) return;
    updated[index].remarks = remarks;
    state = state.copyWith(
      entries: List.unmodifiable(updated),
      dirtyStudentIds: {...state.dirtyStudentIds, studentId},
    );
  }

  /// Save all grade entries via bulk upsert.
  /// If offline, queues via SyncQueueManager. The actual API/queue plumbing
  /// lives in [GradeSaveService] so it is unit-testable without a
  /// ProviderScope; this method handles state transitions only.
  Future<bool> saveGrades() async {
    if (state.selectedAssessmentId == null || state.selectedClassId == null) {
      return false;
    }
    final filledEntries = state.entries
        .where((entry) =>
            entry.marksObtained != null &&
            state.dirtyStudentIds.contains(entry.studentId))
        .toList();
    if (filledEntries.isEmpty) return false;
    state = state.copyWith(isSaving: true, error: null, savedOffline: false);
    late final SyncOwnerScope owner;
    try {
      final auth = ref.read(authProvider);
      owner = SyncOwnerScope.require(
        tenantId: auth.tenantId,
        userId: auth.user?.id,
      );
    } catch (error) {
      return _finishSave(false, const {}, false, error.toString());
    }
    final service = GradeSaveService.withDeps(
      apiPost: generatedGradeApiPost(_api),
      // R7-21: read connectivity LIVE at save time (like the sibling save
      // services) — not a frozen build()-time snapshot that misroutes the save.
      isOnline: () => ref.read(isOnlineProvider),
      enqueueSync: _enqueue,
      tenantIdProvider: () => owner.tenantId,
      userIdProvider: () => owner.userId,
    );
    final accepted = <String>{};
    var savedOffline = false;
    String? errorMessage;
    if (ref.read(isOnlineProvider)) {
      final versionedEntries = filledEntries
          .where((entry) => _baseVersions.containsKey(entry.studentId))
          .toList();
      if (versionedEntries.isNotEmpty) {
        final versioned = await saveVersionedGradesOnline(
          api: _api,
          enqueueSync: _enqueue,
          payload: _payloadFor(versionedEntries),
          tenantId: owner.tenantId,
          userId: owner.userId,
        );
        accepted.addAll(versioned.acceptedStudentIds);
        savedOffline = versioned.savedOffline;
        errorMessage = versioned.errorMessage;
        if (!versioned.success) {
          return _finishSave(false, accepted, savedOffline, errorMessage);
        }
      }
      final newEntries = filledEntries
          .where((entry) => !_baseVersions.containsKey(entry.studentId))
          .toList();
      if (newEntries.isNotEmpty) {
        final result = await service.save(_payloadFor(newEntries));
        if (result.success) {
          accepted.addAll(newEntries.map((entry) => entry.studentId));
          savedOffline = savedOffline || result.savedOffline;
        } else {
          errorMessage = result.errorMessage;
          return _finishSave(false, accepted, savedOffline, errorMessage);
        }
      }
    } else {
      final result = await service.save(_payloadFor(filledEntries));
      if (result.success) {
        accepted.addAll(filledEntries.map((entry) => entry.studentId));
        savedOffline = result.savedOffline;
      } else {
        errorMessage = result.errorMessage;
        return _finishSave(false, accepted, savedOffline, errorMessage);
      }
    }
    return _finishSave(true, accepted, savedOffline, null);
  }

  Map<String, dynamic> _payloadFor(List<GradeEntryModel> entries) {
    final assessment = state.selectedAssessment;
    final payload = GradeSaveService.buildPayload(
      assessmentId: state.selectedAssessmentId!,
      tenantId: _tenantId,
      filledEntries: entries,
      classSectionByStudent: _classSectionByStudent,
      subjectId: assessment?.subjectId,
      termId: assessment?.termId,
    );
    for (final grade
        in (payload['grades'] as List).cast<Map<String, dynamic>>()) {
      final base = _baseVersions[grade['student_id']];
      if (base != null) grade['base_updated_at'] = base.updatedAt;
    }
    return payload;
  }

  bool _finishSave(
    bool success,
    Set<String> accepted,
    bool savedOffline,
    String? errorMessage,
  ) {
    if (!ref.mounted) return success;
    final remainingDirty = {...state.dirtyStudentIds}..removeAll(accepted);
    if (!success) {
      // Surface the service's actionable message (queue-full guidance,
      // missing-FK detail, the backend's rejection) instead of flattening
      // every failure to a generic string.
      state = state.copyWith(
        isSaving: false,
        error: errorMessage ?? 'Failed to save grades',
        dirtyStudentIds: remainingDirty,
      );
      return false;
    }
    state = state.copyWith(
      isSaving: false,
      savedOffline: savedOffline,
      dirtyStudentIds: remainingDirty,
    );
    return true;
  }
}

/// Provider for grade entry state.
final gradeEntryProvider =
    NotifierProvider.autoDispose<GradeEntryNotifier, GradeEntryState>(
  GradeEntryNotifier.new,
);
