import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/offline/intent/intent_providers.dart';
import '../../../core/offline/sync_owner_capture.dart'
    show syncOwnerUnavailableMessage;
import '../../../core/offline/sync_retry_policy.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../../../shared/utils/uuid_validation.dart';
import 'clinic_visit_intent_save.dart';

// showClinicVisitSaveSnackBar lives in clinic_visit_save_feedback.dart
// (file-size budget); re-exported so existing imports keep working.
export 'clinic_visit_intent_save.dart'
    show ClinicVisitDraft, ClinicVisitOccurrence, ClinicVisitSaveResult;
export 'clinic_visit_save_feedback.dart' show showClinicVisitSaveSnackBar;

/// Posts an arbitrary JSON body to a path on [ApiClient].
typedef ApiPost = Future<void> Function(String path, Map<String, dynamic> body);

/// Saves a clinic visit (feature 57, FR-008, US-57.2).
///
/// Online, a create still goes through `POST /clinic-visits`. Every offline
/// save, and a create whose request was lost to a connectivity drop, is
/// retained as ONE typed `clinic_visits.upsert` intent with the SAME visit id
/// as its `record_id`, so a server-committed but response-lost create dedupes
/// instead of double-inserting a medical record. The retired generic
/// `SyncOperation` table envelope is never queued.
class ClinicVisitSaveService {
  static const _uuid = Uuid();

  final ApiPost _apiPost;
  final IntentSaveContext _intents;
  final DateTime Function() _now;
  final String Function() _newVisitId;

  /// Production wiring from a [WidgetRef]; tests use [withDeps].
  ClinicVisitSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _intents = ref.read(intentSaveContextProvider),
        _now = (() => ref.read(tenantClockProvider).now),
        _newVisitId = _uuid.v4;

  @visibleForTesting
  ClinicVisitSaveService.withDeps({
    required ApiPost apiPost,
    required IntentSaveContext intents,
    DateTime Function()? now,
    String Function()? newVisitId,
  })  : _apiPost = apiPost,
        _intents = intents,
        _now = now ?? DateTime.now,
        _newVisitId = newVisitId ?? _uuid.v4;

  static ApiPost _apiPostFromRef(WidgetRef ref) {
    final api = ref.read(apiClientProvider);
    return (path, body) async => api.post<dynamic>(path, data: body);
  }

  /// Saves a new clinic visit.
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
    // The backend refuses a non-UUID student_id; the picker binds a real one.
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
    // Sample the partition BEFORE any await (shared devices change hands).
    final partition = _intents.partition();
    if (partition == null) {
      return const ClinicVisitSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }
    final visitId = _newVisitId();
    final draft = ClinicVisitDraft(
      studentId: studentId,
      complaint: complaint,
      occurrence: ClinicVisitOccurrence.from((now ?? _now)()),
      diagnosis: diagnosis,
      treatment: treatment,
      temperature: temperature,
      notes: notes,
      returnToClass: returnToClass,
      status: status,
    );

    Future<ClinicVisitSaveResult> retain() => saveClinicVisitIntent(
          intents: _intents,
          partition: partition,
          visitId: visitId,
          draft: draft,
          // The device just failed to reach the server or is offline; the
          // dispatcher sends the retained intent when connectivity returns.
          sendWhenOnline: false,
        );

    if (!_intents.isOnline()) return retain();
    try {
      await _apiPost('/clinic-visits', draft.toCreateBody(visitId));
      return const ClinicVisitSaveResult(success: true);
    } catch (e) {
      // Only a genuine connectivity drop is retained. A server response
      // (validation 400, 409) means the visit was REJECTED, not saved.
      if (e is DioException && SyncRetryPolicy.isConnectivityError(e)) {
        return retain();
      }
      return ClinicVisitSaveResult(success: false, errorMessage: e.toString());
    }
  }

  /// Retains a correction of an existing visit as a typed intent bound to
  /// [baseUpdatedAt] (the server version the visit was loaded at). There is
  /// no online correction endpoint in this flow, so it always travels the
  /// typed intent path and is sent when online.
  Future<ClinicVisitSaveResult> saveCorrection({
    required String visitId,
    required String baseUpdatedAt,
    required ClinicVisitDraft draft,
  }) async {
    final partition = _intents.partition();
    if (partition == null) {
      return const ClinicVisitSaveResult(
        success: false,
        errorMessage: syncOwnerUnavailableMessage,
      );
    }
    return saveClinicVisitIntent(
      intents: _intents,
      partition: partition,
      visitId: visitId,
      draft: draft,
      baseVersion: baseUpdatedAt,
    );
  }
}
