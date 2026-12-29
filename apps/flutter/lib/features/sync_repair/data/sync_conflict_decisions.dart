import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../../core/auth/app_secure_storage.dart';
import '../../../core/offline/sync_operation.dart';

/// The device's record of "use the server version" decisions: who, when, which
/// row and the server version if known. Never the row's content.
///
/// Stored as a JSON list in platform secure storage (Keychain or Keystore)
/// under [storageKey], newest last, the last [keptEntries] kept. [read] is the
/// way in for a later sync or a support export; neither reads it yet.
class SyncConflictDecisionLog {
  SyncConflictDecisionLog(this._storage);

  final FlutterSecureStorage _storage;

  static const storageKey = 'sync_conflict_decisions';
  static const keptEntries = 500;

  Future<List<dynamic>> read() async {
    final raw = await _storage.read(key: storageKey);
    if (raw == null) return [];
    try {
      final decoded = jsonDecode(raw);
      if (decoded is List<dynamic>) return decoded;
    } on FormatException {
      // Kept below: an unreadable log must not block the way out.
    }
    await _storage.write(key: '${storageKey}_unreadable', value: raw);
    return [];
  }

  Future<void> add({
    required String decision,
    required SyncOperation row,
    required String userId,
    required String tenantId,
    required String schoolId,
    String? serverVersion,
  }) async {
    final entries = await read()
      ..add({
        'decision': decision,
        'decided_at': DateTime.now().toUtc().toIso8601String(),
        'user_id': userId,
        'tenant_id': tenantId,
        'school_id': schoolId,
        'operation_id': row.id,
        'table': row.table,
        'entity_id': row.entityId,
        'server_version': serverVersion,
      });
    if (entries.length > keptEntries) {
      entries.removeRange(0, entries.length - keptEntries);
    }
    await _storage.write(key: storageKey, value: jsonEncode(entries));
  }
}

final conflictDecisionLogProvider = Provider<SyncConflictDecisionLog>(
  (_) => SyncConflictDecisionLog(appSecureStorage),
);
