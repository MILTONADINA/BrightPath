import 'dart:convert';

import 'sync_operation.dart';

/// Pure result of decoding each entry in a top-level queue list independently.
class SalvagedSyncQueue {
  final List<SyncOperation> operations;
  final List<dynamic> corruptEntries;

  const SalvagedSyncQueue({
    required this.operations,
    required this.corruptEntries,
  });
}

SalvagedSyncQueue salvageSyncQueueEntries(List<dynamic> entries) {
  final operations = <SyncOperation>[];
  final corruptEntries = <dynamic>[];
  for (final entry in entries) {
    try {
      operations.add(
        SyncOperation.fromJson(Map<String, dynamic>.from(entry as Map)),
      );
    } catch (_) {
      corruptEntries.add(entry);
    }
  }
  return SalvagedSyncQueue(
    operations: operations,
    corruptEntries: corruptEntries,
  );
}

/// Returns null unless [raw] is a complete, fully decodable queue generation.
List<SyncOperation>? decodeCompleteSyncQueue(String? raw) {
  if (raw == null) return null;
  try {
    final decoded = jsonDecode(raw);
    if (decoded is! List) return null;
    final salvaged = salvageSyncQueueEntries(decoded);
    return salvaged.corruptEntries.isEmpty ? salvaged.operations : null;
  } catch (_) {
    return null;
  }
}

bool isCompleteSyncQueue(String raw) => decodeCompleteSyncQueue(raw) != null;

/// A missing primary is a write-gap only when a complete backup proves it.
List<SyncOperation>? recoverMissingPrimary(String? backupRaw) =>
    decodeCompleteSyncQueue(backupRaw);

/// Unions generations by durable operation id; the current copy is canonical.
List<SyncOperation> mergeSyncQueueGenerations({
  required List<SyncOperation> backup,
  required List<SyncOperation> current,
}) {
  final byId = <String, SyncOperation>{
    for (final operation in backup) operation.id: operation,
  };
  for (final operation in current) {
    byId[operation.id] = operation;
  }
  return byId.values.toList();
}
