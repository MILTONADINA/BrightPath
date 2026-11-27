import 'package:dio/dio.dart';

import '../offline/sync_replay_scope.dart';
import 'replay_policy_guard.dart';

/// Binds an outgoing request to the durable sync operation being replayed.
/// No-op outside a replay scope.
void bindSyncReplayScope(RequestOptions options) {
  final replayScope = currentSyncReplayScope;
  if (replayScope == null) return;
  // A lost response must replay under the same durable operation key, not
  // re-apply an old create over a newer server correction.
  // Upload reservations are expiring capabilities, not durable mutations;
  // caching one for 24h would make an expired presign impossible to renew.
  if (!options.path.endsWith('/files/upload-url')) {
    options.headers['Idempotency-Key'] = replayScope.operationId;
  }
  // RolesGuard compares X-Tenant-ID with the JWT-derived tenant. Without
  // this binding, a tenant change after claim could commit old-school work
  // into the new school because replay payloads intentionally omit tenant_id.
  if (replayScope.tenantId.isNotEmpty) {
    options.headers['X-Tenant-ID'] = replayScope.tenantId;
  }
  // The backend must also validate this against JWT.sub to close the rarer
  // same-tenant account-switch race; see the audit's cross-scope follow-up.
  if (replayScope.userId.isNotEmpty) {
    options.headers['X-Sync-User-ID'] = replayScope.userId;
  }
  // FR-011: record the bound intent, owner and capture generation before
  // send, so a 401 re-fetch is allowed only for this unchanged binding.
  options.extra[syncReplayBindingExtraKey] = SyncReplayBinding(
    operationId: replayScope.operationId,
    idempotencyKey: options.headers['Idempotency-Key'] as String?,
    principal: replayScope.userId,
    tenant: replayScope.tenantId,
    sessionGeneration: replayScope.sessionGeneration,
  );
}
