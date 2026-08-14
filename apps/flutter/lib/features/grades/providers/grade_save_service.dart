import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_owner_capture.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_retry_policy.dart';
import '../models/grade_entry.dart';
import '../models/grade_scale.dart';
import 'grade_dto_mapper.dart';
import 'grade_generated_api.dart';
import 'grade_offline_enqueue.dart';
import 'grade_payload_validator.dart';
import 'grade_save_result.dart';

export 'grade_save_result.dart';

typedef ApiPost = Future<void> Function(String path, Object body);

typedef IsOnline = bool Function();

typedef TenantIdProvider = String? Function();

typedef EnqueueSyncBatch = Future<void> Function(
  List<SyncOperation> operations,
);

/// Persists graded entries to the API or to the offline sync queue.
class GradeSaveService {
  // The mobile OpenAPI extraction gate requires bulk-upsert maxItems=100, and
  // the 101-row regression test proves this client boundary stays aligned.
  static const _onlineBatchSize = 100;

  final ApiPost _apiPost;
  final IsOnline _isOnline;
  final EnqueueSyncBatch _enqueueSync;
  final TenantIdProvider _tenantIdProvider;
  final UserIdProvider _userIdProvider;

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
    List<GradeScaleBand>? gradeScale,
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
            if (gradeScale != null)
              'letter_grade': gradeForMarks(
                marks: entry.marksObtained!,
                maxMarks: entry.maxMarks,
                bands: gradeScale,
              ),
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
    final owner = captureSyncOwner(_tenantIdProvider, _userIdProvider);
    if (owner == null) {
      return const GradeSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }
    final committedOnline = <String>{};
    if (_isOnline()) {
      final dtos = toCreateGradeDtos(payload);
      for (var start = 0; start < dtos.length; start += _onlineBatchSize) {
        final end = (start + _onlineBatchSize).clamp(0, dtos.length);
        try {
          await _apiPost('/grades/bulk-upsert', dtos.sublist(start, end));
          committedOnline.addAll(
            (payload['grades'] as List)
                .sublist(start, end)
                .cast<Map<String, dynamic>>()
                .map((grade) => grade['student_id'] as String),
          );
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
              owner: owner,
              committedOnlineStudentIds: committedOnline,
            );
          }
          return GradeSaveResult(
            success: false,
            committedOnlineStudentIds: committedOnline,
            errorMessage: '$e',
          );
        }
      }
      return GradeSaveResult(
        success: true,
        committedOnlineStudentIds: committedOnline,
      );
    }
    return _queueOffline(
      payload,
      originalError: null,
      owner: owner,
      committedOnlineStudentIds: committedOnline,
    );
  }

  Future<GradeSaveResult> _queueOffline(
    Map<String, dynamic> payload, {
    required Object? originalError,
    required SyncOwnerScope owner,
    Set<String> committedOnlineStudentIds = const {},
  }) async {
    try {
      await enqueueOfflineGradePayload(
        payload: payload,
        tenantId: owner.tenantId,
        authorId: owner.userId,
        enqueue: _enqueueSync,
      );
      return GradeSaveResult(
        success: true,
        savedOffline: true,
        committedOnlineStudentIds: committedOnlineStudentIds,
      );
    } catch (qe) {
      // Queue-full StateError carries the actionable guidance — surface it.
      return GradeSaveResult(
        success: false,
        committedOnlineStudentIds: committedOnlineStudentIds,
        errorMessage: qe is StateError
            ? qe.message
            : originalError?.toString() ?? 'Failed to save grades',
      );
    }
  }
}
