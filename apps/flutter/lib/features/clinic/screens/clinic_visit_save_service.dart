import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
import '../../../core/offline/sync_payloads_field_ops.dart';
import '../../../core/offline/sync_queue.dart';
import '../../../core/offline/sync_service.dart';

/// Result of a clinic-visit save operation.
class ClinicVisitSaveResult {
  final bool success;
  final bool savedOffline;
  final String? errorMessage;

  const ClinicVisitSaveResult({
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

/// Handles saving a clinic visit to the API or the offline sync queue.
/// Mirrors [AttendanceSaveService] exactly: collaborators are injected as plain
/// function typedefs so the service is unit-testable without a Riverpod
/// ProviderScope, secure storage, or platform channels.
class ClinicVisitSaveService {
  static const _uuid = Uuid();

  final ApiPost _apiPost;
  final IsOnline _isOnline;
  final EnqueueSync _enqueueSync;
  final TenantIdProvider _tenantIdProvider;

  /// Default constructor wires the service from a [WidgetRef]. Production call
  /// sites use this; tests use [ClinicVisitSaveService.withDeps].
  ClinicVisitSaveService(WidgetRef ref)
      : _apiPost = _apiPostFromRef(ref),
        _isOnline = (() => ref.read(isOnlineProvider)),
        _enqueueSync = ((op) => ref.read(syncQueueProvider).enqueue(op)),
        _tenantIdProvider = (() => ref.read(authProvider).tenantId);

  /// Test-only constructor with explicit dependencies.
  @visibleForTesting
  ClinicVisitSaveService.withDeps({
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

  /// Saves a clinic visit.
  ///
  /// Online: POSTs to `/clinic-visits` (tenant_id + attended_by are
  /// server-derived — never sent). On failure (or when offline), generates a
  /// client UUID and enqueues ONE `clinic_visits` sync op whose `data` matches
  /// SyncPushClinicVisitDto exactly, so replay round-trips instead of 400-ing.
  Future<ClinicVisitSaveResult> save({
    required String studentId,
    required String complaint,
    String? diagnosis,
    String? treatment,
    num? temperature,
    String? notes,
    bool? returnToClass,
    String? status,
  }) async {
    final body = <String, dynamic>{
      'student_id': studentId,
      'complaint': complaint,
      if (diagnosis != null && diagnosis.isNotEmpty) 'diagnosis': diagnosis,
      if (treatment != null && treatment.isNotEmpty) 'treatment': treatment,
      if (temperature != null) 'temperature': temperature,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
      if (returnToClass != null) 'return_to_class': returnToClass,
      if (status != null) 'status': status,
    };

    try {
      if (_isOnline()) {
        await _apiPost('/clinic-visits', body);
        return const ClinicVisitSaveResult(success: true);
      }
      await _queueOffline(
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
    } catch (e) {
      // Online save failed — fall back to the offline queue.
      try {
        await _queueOffline(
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
          errorMessage: qe is StateError ? qe.message : e.toString(),
        );
      }
    }
  }

  Future<void> _queueOffline({
    required String studentId,
    required String complaint,
    String? diagnosis,
    String? treatment,
    num? temperature,
    String? notes,
    bool? returnToClass,
    String? status,
  }) async {
    final tenantId = _tenantIdProvider() ?? '';
    // On-device visit time — replay later must keep when it actually happened.
    final now = DateTime.now();
    final hh = now.hour.toString().padLeft(2, '0');
    final mm = now.minute.toString().padLeft(2, '0');
    final ss = now.second.toString().padLeft(2, '0');
    final op = SyncFieldPayloads.clinicVisitOp(
      visitId: _uuid.v4(),
      studentId: studentId,
      complaint: complaint,
      tenantId: tenantId,
      visitDate: now.toIso8601String().split('T').first,
      visitTime: '$hh:$mm:$ss',
      diagnosis: diagnosis,
      treatment: treatment,
      temperature: temperature,
      notes: notes,
      returnToClass: returnToClass,
      status: status,
    );
    await _enqueueSync(op);
  }
}

/// Shows the appropriate [SnackBar] after a clinic-visit save operation.
void showClinicVisitSaveSnackBar(
  BuildContext context, {
  required ClinicVisitSaveResult result,
}) {
  if (!context.mounted) return;

  if (result.success && !result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Clinic visit saved')),
    );
  } else if (result.success && result.savedOffline) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Saved offline — will sync when connected'),
        backgroundColor: Colors.orange.shade700,
      ),
    );
  } else {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('Failed to save visit: ${result.errorMessage}'),
      ),
    );
  }
}
