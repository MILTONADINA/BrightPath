import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/api/error_envelope_contract.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/error_preserves_work.dart';
import '../../../core/offline/sync_retry_policy.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../../../offline/offline_copy.dart';
import '../../../shared/utils/uuid_validation.dart';
import 'clinic_visit_attempt.dart';

// Re-exported from clinic_visit_save_feedback.dart (file-size budget).
export 'clinic_visit_save_feedback.dart' show showClinicVisitSaveSnackBar;

/// Result of a clinic-visit save operation.
class ClinicVisitSaveResult {
  final bool success;
  final String? errorMessage;

  /// Safe words shown in place of the generic failure text.
  final String? notice;

  /// Feature 25 (FR-008): typed server answer of a rejected save.
  final ErrorOutcome? outcome;

  const ClinicVisitSaveResult({
    required this.success,
    this.errorMessage,
    this.notice,
    this.outcome,
  });
}

/// Posts an arbitrary JSON body to a path on [ApiClient].
typedef ApiPost = Future<void> Function(String path, Map<String, dynamic> body);

/// Returns true when the device currently has network connectivity.
typedef IsOnline = bool Function();

/// Saves a clinic visit to the API, and only to the API: every clinical
/// operation is online-only (feature 07 FR-009), so nothing is queued or kept
/// on the device. Collaborators are injected as plain function typedefs so the
/// service is unit-testable without Riverpod.
class ClinicVisitSaveService {
  static const _uuid = Uuid();

  final ApiPost _apiPost;
  final IsOnline _isOnline;
  final DateTime Function() _now;

  /// Body of a sent save that got no answer. An unchanged entry resends it as
  /// it was, so a visit the server did commit is not recorded twice.
  Map<String, dynamic>? _unanswered;

  /// Default constructor wires the service from a [WidgetRef]. Production call
  /// sites use this; tests use [ClinicVisitSaveService.withDeps].
  ClinicVisitSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _now = (() => ref.read(tenantClockProvider).now);

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  ClinicVisitSaveService.withDeps({
    required ApiPost apiPost,
    required IsOnline isOnline,
    DateTime Function()? now,
  })  : _apiPost = apiPost,
        _isOnline = isOnline,
        _now = now ?? DateTime.now;

  static ApiPost _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, body) async => api.post<dynamic>(path, data: body);
  }

  /// Saves a clinic visit.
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
    // Backend @IsUUID() rejects a non-UUID student_id with a 400; the picker
    // binds a real UUID and this keeps every other call site safe too.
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
    if (!_isOnline()) {
      return const ClinicVisitSaveResult(
        success: false,
        errorMessage: kExplicitOfflineMessage,
        notice: kExplicitOfflineMessage,
      );
    }
    final captured = (now ?? _now)().toIso8601String();
    final body = clinicVisitAttemptBody(
      entry: {
        'student_id': studentId,
        'complaint': complaint,
        if (diagnosis != null && diagnosis.isNotEmpty) 'diagnosis': diagnosis,
        if (treatment != null && treatment.isNotEmpty) 'treatment': treatment,
        if (temperature != null) 'temperature': temperature,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
        if (returnToClass != null) 'return_to_class': returnToClass,
        if (status != null) 'status': status,
      },
      stamp: () => {
        'id': _uuid.v4(),
        'intent_id': _uuid.v4(), // FR-011: CreateClinicVisitDto requires it
        'visit_date': captured.split('T').first,
        'visit_time': captured.split('T').last.substring(0, 8),
      },
      retryOf: _unanswered,
    );

    try {
      await _apiPost('/clinic-visits', body);
      _unanswered = null;
      return const ClinicVisitSaveResult(success: true);
    } on DioException catch (e) {
      // No answer is not a refusal: the server may have committed the visit.
      if (SyncRetryPolicy.isConnectivityError(e)) {
        _unanswered = body;
        return const ClinicVisitSaveResult(
          success: false,
          errorMessage: kClinicVisitUnansweredMessage,
          notice: kClinicVisitUnansweredMessage,
        );
      }
      final outcome = decodeDioFailure(e);
      // An unknown outcome may also have been committed: keep the same ids.
      _unanswered = isUnknownProviderOutcome(outcome) ? body : null;
      return ClinicVisitSaveResult(
        success: false,
        errorMessage: outcome.safeSummary,
        outcome: outcome,
      );
    } catch (e) {
      return ClinicVisitSaveResult(success: false, errorMessage: e.toString());
    }
  }
}
