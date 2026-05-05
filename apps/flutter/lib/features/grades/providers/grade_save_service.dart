import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import '../../../core/auth/auth_service.dart';
import '../../../core/offline/connectivity_monitor.dart';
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

  /// Returns the payload that gets POSTed to the bulk-upsert endpoint or
  /// queued for offline replay. Exposed so the Riverpod Notifier can build
  /// the same shape it always did.
  static Map<String, dynamic> buildPayload({
    required String assessmentId,
    required String classId,
    required String? tenantId,
    required List<GradeEntryModel> filledEntries,
  }) {
    return {
      'assessment_id': assessmentId,
      'class_id': classId,
      'tenant_id': tenantId,
      'grades': filledEntries.map((e) => e.toJson()).toList(),
    };
  }

  /// Saves a populated bulk-grade payload.
  ///
  /// When online: POSTs to /grades/bulk-upsert. On HTTP failure, falls back
  /// to the offline queue. When offline (or after fallback), enqueues for
  /// later replay. Returns a [GradeSaveResult] describing the outcome.
  Future<GradeSaveResult> save(Map<String, dynamic> payload) async {
    if (_isOnline()) {
      try {
        await _apiPost('/grades/bulk-upsert', payload);
        return const GradeSaveResult(success: true);
      } catch (e) {
        // Online save failed — fall through to offline queue.
        return _queueOffline(payload, originalError: e);
      }
    } else {
      return _queueOffline(payload, originalError: null);
    }
  }

  Future<GradeSaveResult> _queueOffline(
    Map<String, dynamic> payload, {
    required Object? originalError,
  }) async {
    try {
      final tenantId = _tenantIdProvider() ?? '';
      await _enqueueSync(SyncOperation(
        id: const Uuid().v4(),
        type: SyncOperationType.create,
        table: 'grades',
        entityId: payload['assessmentId'] as String? ?? const Uuid().v4(),
        data: payload,
        tenantId: tenantId,
      ),);
      return const GradeSaveResult(success: true, savedOffline: true);
    } catch (_) {
      return GradeSaveResult(
        success: false,
        errorMessage:
            originalError != null
                ? originalError.toString()
                : 'Failed to save grades',
      );
    }
  }
}
