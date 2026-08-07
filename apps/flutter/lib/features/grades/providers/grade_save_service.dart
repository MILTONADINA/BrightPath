import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_payloads.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_retry_policy.dart';
import '../models/grade_entry.dart';
import 'grade_dto_mapper.dart';
import 'grade_generated_api.dart';
import 'grade_payload_validator.dart';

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

/// Atomically enqueues every operation produced by one Save action.
typedef EnqueueSyncBatch = Future<void> Function(
  List<SyncOperation> operations,
);

/// Persists graded entries to the API or to the offline sync queue.
///
/// Mirrors the AttendanceSaveService DI pattern: collaborators are injected
/// as plain function typedefs so the service can be unit-tested without a
/// Riverpod ProviderScope, secure storage, or platform channels.
class GradeSaveService {
  // The mobile OpenAPI extraction gate requires bulk-upsert maxItems=100, and
  // the 101-row regression test proves this client boundary stays aligned.
  static const _onlineBatchSize = 100;

  final ApiPost _apiPost;
  final IsOnline _isOnline;
  final EnqueueSyncBatch _enqueueSync;
  final TenantIdProvider _tenantIdProvider;
  final UserIdProvider _userIdProvider;

  /// Default constructor wires the service from a [WidgetRef]. Production
  /// call sites use this; tests use [GradeSaveService.withDeps].
  GradeSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueueSync = ref.read(enqueueSyncBatchProvider),
        _tenantIdProvider = (() => ref.read(authProvider).tenantId),
        _userIdProvider = (() => ref.read(authProvider).user?.id);

  /// Constructs the service with explicit dependencies — used by tests
  /// (no Riverpod) and by [GradeEntryNotifier] (which needs to wire the
  /// service from a Riverpod `Ref`, not a `WidgetRef`).
  GradeSaveService.withDeps({
    required ApiPost apiPost,
    required IsOnline isOnline,
    required EnqueueSyncBatch enqueueSync,
    required TenantIdProvider tenantIdProvider,
    UserIdProvider? userIdProvider,
  })  : _apiPost = apiPost,
        _isOnline = isOnline,
        _enqueueSync = enqueueSync,
        _tenantIdProvider = tenantIdProvider,
        _userIdProvider = userIdProvider ?? (() => null);

  static ApiPost _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return generatedGradeApiPost(api);
  }

  /// Builds the save payload. Carries the assessment FK ids needed by BOTH the
  /// online `CreateGradeDto[]` body AND the single-record offline grade sync
  /// ops (SyncPushGradeDto). Each entry's section comes from its active
  /// enrollment because the selected assessment carries only a parent class.
  static Map<String, dynamic> buildPayload({
    required String assessmentId,
    required String? tenantId,
    required List<GradeEntryModel> filledEntries,
    required Map<String, String> classSectionByStudent,
    String? subjectId,
    String? termId,
    String? baseUpdatedAt,
  }) {
    return {
      'assessment_id': assessmentId,
      'tenant_id': tenantId,
      'subject_id': subjectId,
      'term_id': termId,
      // F-023: per-student base version for 409 stale-write detection on the
      // offline replay. Null on a first offline create.
      if (baseUpdatedAt != null) 'base_updated_at': baseUpdatedAt,
      'grades': [
        for (final entry in filledEntries)
          {
            ...entry.toJson(),
            'class_section_id': classSectionByStudent[entry.studentId],
          },
      ],
    };
  }

  /// Saves a populated grade payload. Online: POSTs the flat `CreateGradeDto[]`
  /// array. Offline (or after a connectivity-only fallback): enqueues ONE
  /// single-record op per grade so replay round-trips against SyncPushGradeDto.
  Future<GradeSaveResult> save(Map<String, dynamic> payload) async {
    final validationError = validateGradeSavePayload(payload);
    if (validationError != null) {
      return GradeSaveResult(success: false, errorMessage: validationError);
    }
    // Captured BEFORE the network attempt (see attendance_save_service).
    final authorId = _userIdProvider() ?? '';
    if (_isOnline()) {
      final dtos = toCreateGradeDtos(payload);
      for (var start = 0; start < dtos.length; start += _onlineBatchSize) {
        final end = (start + _onlineBatchSize).clamp(0, dtos.length);
        try {
          await _apiPost('/grades/bulk-upsert', dtos.sublist(start, end));
        } catch (e) {
          // Only the unwritten tail falls back. Earlier batches already
          // succeeded, and re-queueing them with stale base versions would
          // manufacture conflicts during replay.
          if (e is DioException && SyncRetryPolicy.isConnectivityError(e)) {
            final remaining = Map<String, dynamic>.from(payload);
            remaining['grades'] = (payload['grades'] as List).sublist(start);
            return _queueOffline(
              remaining,
              originalError: e,
              authorId: authorId,
            );
          }
          // A server response (400 validation, 409 stale-write) is a real
          // rejection and must never become a poison offline operation.
          return GradeSaveResult(success: false, errorMessage: '$e');
        }
      }
      return const GradeSaveResult(success: true);
    }
    return _queueOffline(payload, originalError: null, authorId: authorId);
  }

  Future<GradeSaveResult> _queueOffline(
    Map<String, dynamic> payload, {
    required Object? originalError,
    String authorId = '',
  }) async {
    try {
      final tenantId = _tenantIdProvider() ?? '';
      final grades =
          (payload['grades'] as List? ?? const []).cast<Map<String, dynamic>>();
      final subjectId = payload['subject_id'] as String?;
      final termId = payload['term_id'] as String?;
      final baseDefault = payload['base_updated_at'] as String?;
      final operations = [
        for (final g in grades)
          SyncPayloads.gradeOp(
            studentId: g['student_id'] as String,
            subjectId: subjectId!,
            assessmentId: payload['assessment_id'] as String,
            classSectionId: g['class_section_id'] as String,
            termId: termId!,
            marksObtained: g['marks_obtained'] as num,
            maxMarks: g['max_marks'] as num,
            letterGrade: g['letter_grade'] as String?,
            remarks: g['remarks'] as String?,
            tenantId: tenantId,
            userId: authorId,
            baseUpdatedAt: (g['base_updated_at'] as String?) ?? baseDefault,
          ),
      ];
      await _enqueueSync(operations);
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
