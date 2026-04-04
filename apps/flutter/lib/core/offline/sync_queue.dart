import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Offline sync queue — queues operations when offline, processes when connected
/// Follows the sync protocol from API_DESIGN_SPEC.md Section 4
enum SyncOperationType { create, update, delete }
enum SyncStatus { pending, syncing, failed, conflicted }
enum ConflictStrategy { lastWriteWins, serverWins, clientWins, manual }

class SyncOperation {
  final String id;
  final SyncOperationType type;
  final String table;
  final Map<String, dynamic> data;
  final int timestamp;
  int retries;
  SyncStatus status;
  final ConflictStrategy conflictStrategy;
  final String tenantId;
  String? lastError;

  SyncOperation({
    required this.id,
    required this.type,
    required this.table,
    required this.data,
    required this.tenantId,
    this.conflictStrategy = ConflictStrategy.lastWriteWins,
    this.retries = 0,
    this.status = SyncStatus.pending,
    this.lastError,
  }) : timestamp = DateTime.now().millisecondsSinceEpoch;

  Map<String, dynamic> toJson() => {
    'id': id,
    'type': type.name,
    'table': table,
    'data': data,
    'timestamp': timestamp,
    'retries': retries,
    'status': status.name,
    'conflictStrategy': conflictStrategy.name,
    'tenantId': tenantId,
    'lastError': lastError,
  };

  factory SyncOperation.fromJson(Map<String, dynamic> json) => SyncOperation(
    id: json['id'] as String,
    type: SyncOperationType.values.byName(json['type'] as String),
    table: json['table'] as String,
    data: Map<String, dynamic>.from(json['data'] as Map),
    tenantId: json['tenantId'] as String,
    conflictStrategy: ConflictStrategy.values.byName(json['conflictStrategy'] as String),
    retries: (json['retries'] as int?) ?? 0,
    status: SyncStatus.values.byName((json['status'] as String?) ?? 'pending'),
    lastError: json['lastError'] as String?,
  );
}

/// Simple queue backed by secure storage (for MVP).
///
/// MIGRATION NOTE: This class should be migrated to the Drift [SyncOperations]
/// table defined in `lib/core/database/tables.dart`. The Drift-backed
/// implementation provides:
///   - Atomic writes (no risk of JSON truncation on crash)
///   - Indexed queries (fast tenant-scoped lookups)
///   - Transactional upserts alongside cached entity writes
///   - No size limits from secure-storage encryption overhead
///
/// Migration steps (incremental — both implementations can coexist):
///   1. Create a `SyncOperationsDao` in `lib/core/database/daos/`.
///   2. Wire [SyncQueueManager.enqueue] to write to the Drift table.
///   3. Wire [SyncQueueManager.pending] getter to query the Drift table.
///   4. Remove the FlutterSecureStorage backing once migration is verified.
///
/// See `lib/core/database/app_database.dart` for the database setup.
class SyncQueueManager {
  static const _storageKey = 'sync_queue';
  static const maxQueueSize = 500;
  static const maxRetries = 5;

  final FlutterSecureStorage _storage;
  List<SyncOperation> _queue = [];

  SyncQueueManager({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage();

  Future<void> init() async {
    final data = await _storage.read(key: _storageKey);
    if (data != null) {
      final list = jsonDecode(data) as List;
      _queue = list.map((e) => SyncOperation.fromJson(e as Map<String, dynamic>)).toList();
    }
  }

  List<SyncOperation> get pending =>
      _queue.where((op) => op.status == SyncStatus.pending).toList();

  List<SyncOperation> get failed =>
      _queue.where((op) => op.status == SyncStatus.failed).toList();

  int get pendingCount => pending.length;
  int get failedCount => failed.length;

  Future<void> enqueue(SyncOperation operation) async {
    if (_queue.length >= maxQueueSize) {
      // Remove oldest completed/failed operations to make room
      _queue.removeWhere((op) => op.status == SyncStatus.failed && op.retries >= maxRetries);
    }
    _queue.add(operation);
    await _persist();
  }

  Future<void> markSyncing(String id) async {
    final opIndex = _queue.indexWhere((o) => o.id == id);
    if (opIndex == -1) return; // Operation already removed
    _queue[opIndex].status = SyncStatus.syncing;
    await _persist();
  }

  Future<void> markCompleted(String id) async {
    _queue.removeWhere((o) => o.id == id);
    await _persist();
  }

  Future<void> markFailed(String id, String error) async {
    final opIndex = _queue.indexWhere((o) => o.id == id);
    if (opIndex == -1) return; // Operation already removed
    final op = _queue[opIndex];
    op.retries++;
    op.lastError = error;
    op.status = op.retries >= maxRetries ? SyncStatus.failed : SyncStatus.pending;
    await _persist();
  }

  Future<void> markConflicted(String id, String reason) async {
    final opIndex = _queue.indexWhere((o) => o.id == id);
    if (opIndex == -1) return; // Operation already removed
    final op = _queue[opIndex];
    op.status = SyncStatus.conflicted;
    op.lastError = reason;
    await _persist();
  }

  int get conflictedCount =>
      _queue.where((op) => op.status == SyncStatus.conflicted).length;

  Future<void> clearAll() async {
    _queue.clear();
    await _persist();
  }

  Future<void> _persist() async {
    await _storage.write(
      key: _storageKey,
      value: jsonEncode(_queue.map((e) => e.toJson()).toList()),
    );
  }
}
