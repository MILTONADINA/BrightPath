import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/cache_refresh_contract.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_owner_scope.dart';
import '../../../core/auth/auth_service.dart';
import '../data/grade_entry_snapshot_cache.dart';
import '../data/grade_scale_cache.dart';
import '../data/grade_scale_loader.dart';
import '../models/grade_entry.dart';
import '../models/grade_scale.dart';
import 'grade_base_versions.dart';
import 'grade_committed_base_refresh.dart';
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
part 'grade_entry_notifier_save.dart';
part 'grade_entry_notifier_save_finish.dart';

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
    _scaleCache = ref.watch(gradeScaleCacheProvider);
    return const GradeEntryState();
  }

  /// Update marks using the active tenant grading scale.
  void updateMarks(String studentId, double? marks) {
    final updated = List<GradeEntryModel>.from(state.entries);
    final index = updated.indexWhere((e) => e.studentId == studentId);
    if (index == -1) return;
    updated[index].updateMarks(marks, scale: state.gradeScale);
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

  Future<bool> saveGrades() => saveGradeEntries(this);

  GradeEntryState get _saveState => state;
  set _saveState(GradeEntryState value) => state = value;
  AuthState get _saveAuth => ref.read(authProvider);
  bool get _saveOnline => ref.read(isOnlineProvider);
  IntentSaveContext get _saveIntents => ref.read(intentSaveContextProvider);
  bool get _saveMounted => ref.mounted;
}

/// Provider for grade entry state.
final gradeEntryProvider =
    NotifierProvider.autoDispose<GradeEntryNotifier, GradeEntryState>(
  GradeEntryNotifier.new,
);
