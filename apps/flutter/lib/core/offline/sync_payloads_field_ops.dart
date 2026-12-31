import 'package:uuid/uuid.dart';

import 'sync_operation.dart';

/// Offline sync-op builder for the security patrol round. Same critical
/// contract as [SyncPayloads]: `data` must match the backend single-record sync
/// DTO exactly (snake_case, whitelisted keys), because replay POSTs it verbatim
/// to `/sync/record/:table` validated with forbidNonWhitelisted. Guarded by
/// sync_payloads_contract_test.dart.
///
/// The builder carries the ON-DEVICE capture time (round_time): a record logged
/// offline and synced hours later must keep the time it actually happened — the
/// DB default would stamp it with the SYNC time, corrupting history, today-views
/// and daily stats.
///
/// There is no clinic-visit builder: every clinical operation is online-only
/// (feature 07 FR-009).
class SyncFieldPayloads {
  const SyncFieldPayloads._();

  static const _uuid = Uuid();

  /// One offline operation for a security patrol round. tenant_id + officer_id
  /// are server-derived. [roundId] is a client-generated UUID reused across
  /// replays for idempotency. [roundTime] is the ISO8601 on-device patrol time.
  static SyncOperation securityRoundOp({
    required String roundId,
    required String checkpoint,
    required String tenantId,
    String userId = '',
    String? roundTime,
    String? status,
    String? notes,
    String? baseUpdatedAt,
  }) {
    return SyncOperation(
      id: _uuid.v4(),
      type: SyncOperationType.create,
      table: 'security_rounds',
      entityId: roundId,
      tenantId: tenantId,
      userId: userId,
      data: <String, dynamic>{
        'id': roundId,
        'checkpoint': checkpoint,
        if (roundTime != null) 'round_time': roundTime,
        if (status != null) 'status': status,
        if (notes != null) 'notes': notes,
        if (baseUpdatedAt != null) '_base_updated_at': baseUpdatedAt,
      },
    );
  }
}
