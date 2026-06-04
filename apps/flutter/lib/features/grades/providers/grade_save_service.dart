import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_payloads.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_service.dart';
import '../models/grade_entry.dart';

/// Result of a grade-save attempt.
class GradeSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const GradeSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
  });
}

/// Posts an arbitrary JSON body to a path on [ApiClient].
typedef ApiPost = Future<void> Function(String path, Map<String, dynamic> body);

/// Returns true when the device currently has network connectivity.
typedef IsOnline = bool Function();

/// Returns the active tenant id, or null if none.
typedef TenantIdProvider = String? Function();

/// Enqueues a single sync operation for later replay.
typedef EnqueueSync = Future<void> Function(SyncOperation operation);

/// Persists graded entries to the API or to the offline sync queue.
///
/// Mirrors the AttendanceSaveService DI pattern: collaborators are injected
/// as plain function typedefs so the service can be unit-tested without a
/// Riverpod ProviderScope, secure storage, or platform channels.
class GradeSaveService {
  final ApiPost _apiPost;
  final IsOnline _isOnline;
  final EnqueueSync _enqueueSync;
  final TenantIdProvider _tenantIdProvider;

  /// Default constructor wires the service from a [WidgetRef]. Production
  /// call sites use this; tests use [GradeSaveService.withDeps].
  GradeSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueueSync = ((op) => ref.read(syncQueueProvider).enqueue(op)),
        _tenantIdProvider = (() => ref.read(authProvider).tenantId);

  /// Constructs the service with explicit dependencies — used by tests
  /// (no Riverpod) and by [GradeEntryNotifier] (which needs to wire the
  /// service from a Riverpod `Ref`, not a `WidgetRef`).
  GradeSaveService.withDeps({
    required ApiPost apiPost,
    required IsOnline isOnline,
    required EnqueueSync enqueueSync,
    required TenantIdProvider tenantIdProvider,
  })  : _apiPost = apiPost,
        _isOnline = isOnline,
        _enqueueSync = enqueueSync,
        _tenantIdProvider = tenantIdProvider;

  static ApiPost _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, body) async => api.post<dynamic>(path, data: body);
  }

  /// Builds the save payload. Carries the assessment FK ids needed by BOTH the
  /// online `CreateGradeDto[]` body AND the single-record offline grade sync
  /// ops (SyncPushGradeDto). `subjectId`/`classSectionId`/`termId` come from the
  /// selected assessment row (the /grades/assessments response includes them).
  static Map<String, dynamic> buildPayload({
    required String assessmentId,
    required String classId,
    required String? tenantId,
    required List<GradeEntryModel> filledEntries,
    String? subjectId,
    String? classSectionId,
    String? termId,
  }) {
    return {
      'assessment_id': assessmentId,
      'class_id': classId,
      'tenant_id': tenantId,
      'subject_id': subjectId,
      'class_section_id': classSectionId ?? classId,
      'term_id': termId,
      'grades': filledEntries.map((e) => e.toJson()).toList(),
    };
  }

  /// Saves a populated grade payload.
  ///
  /// When online: POSTs to /grades/bulk-upsert (unchanged body shape). On
  /// failure, falls back to the offline queue. When offline (or after
  /// fallback), enqueues ONE single-record op per grade so replay round-trips
  /// against SyncPushGradeDto.
  ///
  /// TODO(grades-online-contract): the online /grades/bulk-upsert endpoint
  /// validates a flat `CreateGradeDto[]` array, but this still posts the
  /// historical `{assessment_id, class_id, tenant_id, grades:[...]}` map. That
  /// online-shape mismatch is a SEPARATE pre-existing bug (out of scope for the
  /// offline-sync findings); kept unchanged here to avoid widening the
  /// `ApiPost` Map→dynamic typedef across every call site. The OFFLINE replay
  /// shape — the actual data-loss path — is fixed below.
  Future<GradeSaveResult> save(Map<String, dynamic> payload) async {
    if (_isOnline()) {
      try {
        await _apiPost('/grades/bulk-upsert', payload);
        return const GradeSaveResult(success: true);
      } catch (e) {
        return _queueOffline(payload, originalError: e);
      }
    }
    return _queueOffline(payload, originalError: null);
  }

  Future<GradeSaveResult> _queueOffline(
    Map<String, dynamic> payload, {
    required Object? originalError,
  }) async {
    try {
      final tenantId = _tenantIdProvider() ?? '';
      final grades =
          (payload['grades'] as List? ?? const []).cast<Map<String, dynamic>>();
      for (final g in grades) {
        await _enqueueSync(SyncPayloads.gradeOp(
          studentId: g['student_id'] as String,
          subjectId: payload['subject_id'] as String? ?? '',
          assessmentId: payload['assessment_id'] as String,
          classSectionId: (payload['class_section_id'] ??
              payload['class_id']) as String,
          termId: payload['term_id'] as String? ?? '',
          marksObtained: g['marks_obtained'] as num,
          maxMarks: g['max_marks'] as num,
          letterGrade: g['letter_grade'] as String?,
          remarks: g['remarks'] as String?,
          tenantId: tenantId,
          // TODO(Finding #22): pass baseUpdatedAt once the student-load path
          // also fetches the existing grade row's server updated_at. On first
          // offline create there is no base version to send.
        ),);
      }
      return const GradeSaveResult(success: true, savedOffline: true);
    } catch (_) {
      return GradeSaveResult(
        success: false,
        errorMessage:
            originalError != null ? originalError.toString() : 'Failed to save grades',
      );
    }
  }
}
