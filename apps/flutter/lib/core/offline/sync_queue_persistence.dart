import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../monitoring/sentry_service.dart';
import 'sync_operation.dart';

/// Result of loading the persisted queue from storage.
class SyncQueueLoad {
  /// Operations that decoded successfully.
  final List<SyncOperation> operations;

  /// How many persisted entries failed to decode and were skipped/quarantined.
  final int corruptCount;

  /// True when the whole blob was unparseable (not just individual entries).
  final bool wholeBlobReset;

  const SyncQueueLoad({
    required this.operations,
    this.corruptCount = 0,
    this.wholeBlobReset = false,
  });
}

/// Owns secure-storage I/O for the sync queue plus crash-safe decode recovery.
///
/// F-024: decode the persisted list PER ENTRY. Every op that parses is kept;
/// the ones that do not are skipped (counted), and the raw corrupt payload is
/// written to a quarantine key + a Sentry event is captured. Only when the
/// TOP-LEVEL JSON itself is unparseable do we fall back to a full reset (still
/// quarantined + captured). This prevents one malformed entry (e.g. a truncated
/// tail from a crash mid-write) from silently destroying every valid sibling
/// op (queued attendance/clinic/security writes).
class SyncQueuePersistence {
  static const storageKey = 'sync_queue';
  static const quarantineKey = 'sync_queue_corrupt';

  final FlutterSecureStorage _storage;

  /// Indirection so tests can assert Sentry capture without a real DSN.
  final Future<void> Function(Object error, {StackTrace? stackTrace,
      Map<String, dynamic>? extras,}) _capture;

  SyncQueuePersistence({
    required FlutterSecureStorage storage,
    Future<void> Function(Object error,
            {StackTrace? stackTrace, Map<String, dynamic>? extras,})?
        capture,
  })  : _storage = storage,
        _capture = capture ?? _defaultCapture;

  static Future<void> _defaultCapture(Object error,
      {StackTrace? stackTrace, Map<String, dynamic>? extras,}) {
    return SentryService.captureException(error,
        stackTrace: stackTrace, extras: extras,);
  }

  Future<SyncQueueLoad> load() async {
    final data = await _storage.read(key: storageKey);
    if (data == null) return const SyncQueueLoad(operations: []);

    dynamic decoded;
    try {
      decoded = jsonDecode(data);
    } catch (e, st) {
      // Top-level JSON is garbage — cannot salvage anything. Quarantine + log.
      await _quarantine(data, 'top-level JSON unparseable: $e');
      await _capture(
        StateError('[SyncQueue] corrupt queue blob reset'),
        stackTrace: st,
        extras: {'reason': 'top_level_unparseable', 'error': e.toString()},
      );
      await _storage.delete(key: storageKey);
      return const SyncQueueLoad(
          operations: [], wholeBlobReset: true, corruptCount: 1,);
    }

    if (decoded is! List) {
      await _quarantine(data, 'persisted value is not a JSON list');
      await _capture(
        StateError('[SyncQueue] persisted queue was not a list — reset'),
        extras: {'reason': 'not_a_list'},
      );
      await _storage.delete(key: storageKey);
      return const SyncQueueLoad(
          operations: [], wholeBlobReset: true, corruptCount: 1,);
    }

    final ops = <SyncOperation>[];
    final corrupt = <dynamic>[];
    for (final entry in decoded) {
      try {
        ops.add(SyncOperation.fromJson(entry as Map<String, dynamic>));
      } catch (e) {
        // Salvage: skip just this entry, keep the rest.
        corrupt.add(entry);
        debugPrint('[SyncQueue] skipped 1 corrupt queue entry: $e');
      }
    }

    if (corrupt.isNotEmpty) {
      await _quarantine(
        jsonEncode(corrupt),
        '${corrupt.length} corrupt entr${corrupt.length == 1 ? 'y' : 'ies'} '
        'skipped; ${ops.length} salvaged',
      );
      await _capture(
        StateError('[SyncQueue] ${corrupt.length} corrupt entries salvaged'),
        extras: {
          'reason': 'per_entry_salvage',
          'corrupt': corrupt.length,
          'salvaged': ops.length,
        },
      );
    }

    return SyncQueueLoad(operations: ops, corruptCount: corrupt.length);
  }

  Future<void> persist(List<SyncOperation> queue) async {
    await _storage.write(
      key: storageKey,
      value: jsonEncode(queue.map((e) => e.toJson()).toList()),
    );
  }

  Future<void> delete() => _storage.delete(key: storageKey);

  /// Reads the quarantined corrupt payload (for diagnostics/tests). Null if none.
  Future<String?> readQuarantine() => _storage.read(key: quarantineKey);

  Future<void> _quarantine(String raw, String reason) async {
    final payload = jsonEncode({
      'capturedAt': DateTime.now().toUtc().toIso8601String(),
      'reason': reason,
      'raw': raw,
    });
    await _storage.write(key: quarantineKey, value: payload);
  }
}
