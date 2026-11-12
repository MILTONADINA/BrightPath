import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';

/// Repair kinds accepted by POST /sync/repair-advisories (SYNC_REPAIR_KINDS).
enum SyncRepairKind {
  corruption('CORRUPTION'),
  keyLoss('KEY_LOSS'),
  migrationFailure('MIGRATION_FAILURE'),
  logoutReset('LOGOUT_RESET'),
  custodyChange('CUSTODY_CHANGE'),
  userReset('USER_RESET');

  const SyncRepairKind(this.wire);
  final String wire;
}

/// The server acknowledgement. `recovery_of_lost_bytes` is always
/// `NOT_CLAIMED`: the server records the disclosure, it restores nothing.
class SyncRepairAdvisory {
  const SyncRepairAdvisory({
    required this.advisoryId,
    required this.intentId,
    required this.unsyncedCount,
    required this.disclosedRpo,
    required this.acknowledgedAt,
  });

  final String advisoryId;
  final String intentId;
  final int unsyncedCount;
  final String disclosedRpo;
  final String acknowledgedAt;

  static SyncRepairAdvisory? tryParse(Object? json) {
    if (json is! Map) return null;
    final id = json['advisory_id'];
    final intent = json['intent_id'];
    final count = json['unsynced_count'];
    final rpo = json['disclosed_rpo'];
    final at = json['acknowledged_at'];
    if (id is! String || intent is! String || count is! int) return null;
    if (rpo is! String || at is! String) return null;
    if (json['recovery_of_lost_bytes'] != 'NOT_CLAIMED') return null;
    return SyncRepairAdvisory(
      advisoryId: id,
      intentId: intent,
      unsyncedCount: count,
      disclosedRpo: rpo,
      acknowledgedAt: at,
    );
  }
}

/// One repair intent. Keep the same instance across retries of one user
/// decision so a timeout replay returns the first advisory instead of a second.
class SyncRepairIntent {
  const SyncRepairIntent({
    required this.intentId,
    required this.idempotencyKey,
    required this.kind,
    required this.unsyncedCount,
    required this.disclosedRpo,
  });

  final String intentId;
  final String idempotencyKey;
  final SyncRepairKind kind;
  final int unsyncedCount;
  final String disclosedRpo;

  Map<String, Object> toJson() => {
        'intent_id': intentId,
        'idempotency_key': idempotencyKey,
        'repair_kind': kind.wire,
        'unsynced_count': unsyncedCount,
        'disclosed_rpo': disclosedRpo,
      };
}

/// NestJS client for POST /sync/repair-advisories (US-57.6). The principal
/// and tenant come from the verified session on the server; the body carries
/// none of them.
class SyncRepairApi {
  SyncRepairApi(this._client);

  final ApiClient _client;

  /// Returns the acknowledgement, or null when the server did not acknowledge
  /// (any error). The caller must not delete anything without one.
  Future<SyncRepairAdvisory?> acknowledge(SyncRepairIntent intent) async {
    try {
      final response = await _client.dio.post<Object?>(
        '/sync/repair-advisories',
        data: intent.toJson(),
        options: Options(
          headers: {'Idempotency-Key': intent.idempotencyKey},
        ),
      );
      return SyncRepairAdvisory.tryParse(response.data);
    } on DioException {
      return null;
    }
  }
}

final syncRepairApiProvider = Provider<SyncRepairApi>(
  (ref) => SyncRepairApi(ref.watch(apiClientProvider)),
);
