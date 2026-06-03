/// Offline sync queue — queues operations when offline, processes when connected
/// Follows the sync protocol from API_DESIGN_SPEC.md Section 4
enum SyncOperationType { create, update, delete }

enum SyncStatus { pending, syncing, failed, conflicted }

enum ConflictStrategy { lastWriteWins, serverWins, clientWins, manual }

class SyncOperation {
  final String id;
  final SyncOperationType type;
  final String table;
  final String entityId;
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
    required this.entityId,
    required this.data,
    required this.tenantId,
    this.conflictStrategy = ConflictStrategy.lastWriteWins,
    this.retries = 0,
    this.status = SyncStatus.pending,
    this.lastError,
    int? timestamp,
  }) : timestamp = timestamp ?? DateTime.now().millisecondsSinceEpoch;

  SyncOperation copyWith({
    String? id,
    SyncOperationType? type,
    String? table,
    String? entityId,
    Map<String, dynamic>? data,
    int? timestamp,
    int? retries,
    SyncStatus? status,
    ConflictStrategy? conflictStrategy,
    String? tenantId,
    String? lastError,
  }) {
    return SyncOperation(
      id: id ?? this.id,
      type: type ?? this.type,
      table: table ?? this.table,
      entityId: entityId ?? this.entityId,
      data: data ?? this.data,
      tenantId: tenantId ?? this.tenantId,
      conflictStrategy: conflictStrategy ?? this.conflictStrategy,
      retries: retries ?? this.retries,
      status: status ?? this.status,
      lastError: lastError ?? this.lastError,
      timestamp: timestamp ?? this.timestamp,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type.name,
        'table': table,
        'entityId': entityId,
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
        entityId: (json['entityId'] as String?) ?? '',
        data: Map<String, dynamic>.from(json['data'] as Map),
        tenantId: json['tenantId'] as String,
        conflictStrategy: ConflictStrategy.values
            .byName(json['conflictStrategy'] as String),
        retries: (json['retries'] as int?) ?? 0,
        status: SyncStatus.values
            .byName((json['status'] as String?) ?? 'pending'),
        lastError: json['lastError'] as String?,
        timestamp: json['timestamp'] as int?,
      );
}
