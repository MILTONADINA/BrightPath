import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_payloads.dart';
import '../../../core/offline/sync_queue.dart';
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

/// Posts an arbitrary JSON body (object or array) to a path on [ApiClient].
typedef ApiPost = Future<void> Function(String path, Object body);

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
        _enqueueSync = ref.read(enqueueSyncProvider),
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
    String? baseUpdatedAt,
  }) {
    return {
      'assessment_id': assessmentId,
      'class_id': classId,
      'tenant_id': tenantId,
      'subject_id': subjectId,
      'class_section_id': classSectionId ?? classId,
      'term_id': termId,
      // F-023: per-student base version for 409 stale-write detection on the
      // offline replay. Null on a first offline create.
      if (baseUpdatedAt != null) 'base_updated_at': baseUpdatedAt,
      'grades': filledEntries.map((e) => e.toJson()).toList(),
    };
  }

  /// Reshapes the internal save payload into the flat `CreateGradeDto[]` array
  /// the backend `/grades/bulk-upsert` endpoint validates. Only the DTO's
  /// whitelisted keys are emitted (the endpoint uses forbidNonWhitelisted, so a
  /// stray key — e.g. class_section_id — would 400). Optional fields are omitted
  /// when absent.
  static List<Map<String, dynamic>> toCreateGradeDtos(
    Map<String, dynamic> payload,
  ) {
    final grades =
        (payload['grades'] as List? ?? const []).cast<Map<String, dynamic>>();
    return [
      for (final g in grades)
        {
          'tenant_id': payload['tenant_id'],
          'student_id': g['student_id'],
          'subject_id': payload['subject_id'],
          'assessment_id': payload['assessment_id'],
          'class_id': payload['class_id'],
          'term_id': payload['term_id'],
          'marks_obtained': g['marks_obtained'],
          'max_marks': g['max_marks'],
          if (g['letter_grade'] != null) 'letter_grade': g['letter_grade'],
          if (g['points'] != null) 'points': g['points'],
          if (g['remarks'] != null) 'remarks': g['remarks'],
        },
    ];
  }

  /// Saves a populated grade payload.
  ///
  /// When online: POSTs the flat `CreateGradeDto[]` array the backend expects.
  /// On failure, falls back to the offline queue. When offline (or after
  /// fallback), enqueues ONE single-record op per grade so replay round-trips
  /// against SyncPushGradeDto.
  Future<GradeSaveResult> save(Map<String, dynamic> payload) async {
    if (_isOnline()) {
      try {
        await _apiPost('/grades/bulk-upsert', toCreateGradeDtos(payload));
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
      final subjectId = payload['subject_id'] as String?;
      final termId = payload['term_id'] as String?;
      final classSectionId =
          (payload['class_section_id'] ?? payload['class_id']) as String?;
      // Hard-validate FK ids BEFORE enqueueing: empty subject/term/class_section
      // would 400 forever on every replay (poison op). F-023: replay updated_at.
      if (grades.isNotEmpty &&
          ((subjectId?.isEmpty ?? true) ||
              (termId?.isEmpty ?? true) ||
              (classSectionId?.isEmpty ?? true))) {
        return const GradeSaveResult(
          success: false,
          errorMessage: 'Cannot save grades offline — assessment missing '
              'subject/term. Reconnect and retry.',
        );
      }
      final baseDefault = payload['base_updated_at'] as String?;
      for (final g in grades) {
        await _enqueueSync(
          SyncPayloads.gradeOp(
            studentId: g['student_id'] as String,
            subjectId: subjectId!,
            assessmentId: payload['assessment_id'] as String,
            classSectionId: classSectionId!,
            termId: termId!,
            marksObtained: g['marks_obtained'] as num,
            maxMarks: g['max_marks'] as num,
            letterGrade: g['letter_grade'] as String?,
            remarks: g['remarks'] as String?,
            tenantId: tenantId,
            baseUpdatedAt: (g['base_updated_at'] as String?) ?? baseDefault,
          ),
        );
      }
      return const GradeSaveResult(success: true, savedOffline: true);
    } catch (qe) {
      // Queue-full StateError carries the actionable guidance — surface it.
      return GradeSaveResult(
        success: false,
        errorMessage: qe is StateError
            ? qe.message
            : originalError?.toString() ?? 'Failed to save grades',
      );
    }
  }
}
