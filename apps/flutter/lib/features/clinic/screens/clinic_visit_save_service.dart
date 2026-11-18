import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/error_envelope_contract.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_enqueue.dart';
import '../../../core/offline/sync_owner_capture.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_retry_policy.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../../../shared/utils/uuid_validation.dart';
import 'clinic_visit_offline_enqueue.dart';

// Re-exported from clinic_visit_save_feedback.dart (file-size budget).
export 'clinic_visit_save_feedback.dart' show showClinicVisitSaveSnackBar;

/// Result of a clinic-visit save operation.
class ClinicVisitSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  /// Feature 25 (FR-008): typed server answer of a rejected save.
  final ErrorOutcome? outcome;

  const ClinicVisitSaveResult({
    required this.success,
    this.savedOffline = false,
    this.errorMessage,
    this.outcome,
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

/// Handles saving a clinic visit to the API or the offline sync queue.
/// Mirrors [AttendanceSaveService]: collaborators are injected as plain
/// function typedefs so the service is unit-testable without Riverpod.
class ClinicVisitSaveService {
  static const _uuid = Uuid();

  final ApiPost _apiPost;
  final IsOnline _isOnline;
  final EnqueueSync _enqueueSync;
  final TenantIdProvider _tenantIdProvider;
  final UserIdProvider _userIdProvider;
  final DateTime Function() _now;

  /// Default constructor wires the service from a [WidgetRef]. Production call
  /// sites use this; tests use [ClinicVisitSaveService.withDeps].
  ClinicVisitSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueueSync = ref.read(enqueueSyncProvider),
        _tenantIdProvider = (() => ref.read(authProvider).tenantId),
        _userIdProvider = (() => ref.read(authProvider).user?.id),
        _now = (() => ref.read(tenantClockProvider).now);

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  ClinicVisitSaveService.withDeps({
    required ApiPost apiPost,
    required IsOnline isOnline,
    required EnqueueSync enqueueSync,
    required TenantIdProvider tenantIdProvider,
    UserIdProvider? userIdProvider,
    DateTime Function()? now,
  })  : _apiPost = apiPost,
        _isOnline = isOnline,
        _enqueueSync = enqueueSync,
        _tenantIdProvider = tenantIdProvider,
        _userIdProvider = userIdProvider ?? (() => null),
        _now = now ?? DateTime.now;

  static ApiPost _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, body) async => api.post<dynamic>(path, data: body);
  }

  /// Saves a clinic visit. R8-15: ONE client UUID is minted up front and reused
  /// for BOTH the online POST `id` and the offline op, so a server-committed but
  /// response-lost write re-queues the SAME id and dedupes (backend keys
  /// idempotency on it) instead of double-inserting a medical record.
  Future<ClinicVisitSaveResult> save({
    required String studentId,
    required String complaint,
    String? diagnosis,
    String? treatment,
    num? temperature,
    String? notes,
    bool? returnToClass,
    String? status,
    DateTime Function()? now,
  }) async {
    // Backend @IsUUID() rejects a non-UUID student_id — online with a 400,
    // The picker binds a real UUID; this keeps any call site poison-op-safe.
    if (!isUuid(studentId)) {
      return const ClinicVisitSaveResult(
        success: false,
        errorMessage: 'Select a student from the search results before saving.',
      );
    }
    if (temperature != null &&
        (temperature.toDouble() * 10).roundToDouble() !=
            temperature.toDouble() * 10) {
      return const ClinicVisitSaveResult(
        success: false,
        errorMessage: 'Temperature must use at most one decimal place.',
      );
    }
    final visitId = _uuid.v4();
    final occurrence = ClinicVisitOccurrence.from((now ?? _now)());
    final body = <String, dynamic>{
      'id': visitId,
      'intent_id': _uuid.v4(), // FR-011: CreateClinicVisitDto requires it
      'student_id': studentId,
      'complaint': complaint,
      'visit_date': occurrence.date,
      'visit_time': occurrence.time,
      if (diagnosis != null && diagnosis.isNotEmpty) 'diagnosis': diagnosis,
      if (treatment != null && treatment.isNotEmpty) 'treatment': treatment,
      if (temperature != null) 'temperature': temperature,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
      if (returnToClass != null) 'return_to_class': returnToClass,
      if (status != null) 'status': status,
    };

    final owner = captureSyncOwner(_tenantIdProvider, _userIdProvider);
    if (owner == null) {
      return const ClinicVisitSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }

    Future<ClinicVisitSaveResult> queueOffline(Object? cause) async {
      try {
        await enqueueClinicVisitOffline(
          enqueue: _enqueueSync,
          owner: owner,
          occurrence: occurrence,
          visitId: visitId,
          studentId: studentId,
          complaint: complaint,
          diagnosis: diagnosis,
          treatment: treatment,
          temperature: temperature,
          notes: notes,
          returnToClass: returnToClass,
          status: status,
        );
        return const ClinicVisitSaveResult(success: true, savedOffline: true);
      } catch (qe) {
        // Queue-full StateError carries the actionable guidance — surface it.
        return ClinicVisitSaveResult(
          success: false,
          errorMessage:
              qe is StateError ? qe.message : (cause ?? qe).toString(),
        );
      }
    }

    if (!_isOnline()) return queueOffline(null);
    try {
      await _apiPost('/clinic-visits', body);
      return const ClinicVisitSaveResult(success: true);
    } catch (e) {
      // R9-22: ONLY a genuine connectivity drop falls to the offline queue.
      // A server HTTP response (e.g. a validation 400) means the visit was
      // REJECTED, not "saved offline" — queueing it would create a poison op
      // that 400s forever. Surface the real error so the form can correct it.
      if (e is DioException && SyncRetryPolicy.isConnectivityError(e)) {
        return queueOffline(e);
      }
      if (e is DioException) {
        final outcome = decodeDioFailure(e);
        return ClinicVisitSaveResult(
          success: false,
          errorMessage: outcome.safeSummary,
          outcome: outcome,
        );
      }
      return ClinicVisitSaveResult(success: false, errorMessage: e.toString());
    }
  }
}
