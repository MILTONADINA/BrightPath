import 'dart:async';

import 'sync_operation.dart';

final Object _syncReplayScopeKey = Object();

/// Identity captured on the durable operation being replayed.
class SyncReplayScope {
  final String operationId;
  final String userId;
  final String tenantId;

  const SyncReplayScope({
    required this.operationId,
    required this.userId,
    required this.tenantId,
  });
}

/// Current replay identity, propagated through Dio's asynchronous interceptor.
SyncReplayScope? get currentSyncReplayScope =>
    Zone.current[_syncReplayScopeKey] as SyncReplayScope?;

/// Keeps every backend call made by a composite replay (presign, confirm,
/// reconcile) bound to the tenant that originally owned the queued work.
Future<T> runInSyncReplayScope<T>(
  SyncOperation operation,
  Future<T> Function() action,
) {
  return runZoned(
    action,
    zoneValues: {
      _syncReplayScopeKey: SyncReplayScope(
        operationId: operation.id,
        userId: operation.userId,
        tenantId: operation.tenantId,
      ),
    },
  );
}
