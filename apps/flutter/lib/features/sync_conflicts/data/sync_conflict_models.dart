/// Wire shapes of GET /sync/conflicts/:conflictId and its resolution route
/// (backend/src/sync/sync-conflict-view.helper.ts, view version FR-021.v1).
library;

enum SyncConflictAction {
  keepServer('KEEP_SERVER'),
  applyAuthored('APPLY_AUTHORED');

  const SyncConflictAction(this.wire);
  final String wire;

  static SyncConflictAction? fromWire(Object? value) {
    for (final action in values) {
      if (action.wire == value) return action;
    }
    return null;
  }
}

class SyncConflictResolutionEntry {
  const SyncConflictResolutionEntry({
    required this.resolutionVersion,
    required this.action,
    required this.resolvedAt,
  });

  final int resolutionVersion;
  final String action;
  final String resolvedAt;
}

/// Both retained versions side by side. [authoredVersion] and [serverVersion]
/// are shown verbatim; nothing here merges, orders by timestamp or picks a
/// winner (FR-021).
class SyncConflictView {
  const SyncConflictView({
    required this.conflictId,
    required this.conflictClass,
    required this.authoredVersion,
    required this.serverVersion,
    required this.isOpen,
    required this.nextResolutionVersion,
    required this.resolutions,
  });

  final String conflictId;
  final String conflictClass;
  final Map<String, Object?> authoredVersion;
  final Map<String, Object?>? serverVersion;
  final bool isOpen;

  /// The compare-and-set version a resolution must name.
  final int nextResolutionVersion;
  final List<SyncConflictResolutionEntry> resolutions;

  /// Fails closed: an unrecognised shape is not rendered as a resolvable
  /// conflict.
  static SyncConflictView? tryParse(Object? json) {
    if (json is! Map) return null;
    final id = json['conflict_id'];
    final version = json['resolution_version'];
    final authored = json['authored_version'];
    final server = json['server_version'];
    final state = json['state'];
    if (id is! String || version is! int || version < 1) return null;
    if (state != 'OPEN' && state != 'RESOLVED') return null;
    final history = json['resolutions'];
    return SyncConflictView(
      conflictId: id,
      conflictClass: json['conflict_class'] is String
          ? json['conflict_class'] as String
          : 'UNKNOWN',
      authoredVersion: _asMap(authored),
      serverVersion: server == null ? null : _asMap(server),
      isOpen: state == 'OPEN',
      nextResolutionVersion: version,
      resolutions: [
        if (history is List)
          for (final entry in history)
            if (entry is Map &&
                entry['resolution_version'] is int &&
                entry['action'] is String)
              SyncConflictResolutionEntry(
                resolutionVersion: entry['resolution_version'] as int,
                action: entry['action'] as String,
                resolvedAt: entry['resolved_at']?.toString() ?? '',
              ),
      ],
    );
  }
}

Map<String, Object?> _asMap(Object? value) {
  if (value is Map) {
    return {for (final e in value.entries) e.key.toString(): e.value};
  }
  return {'value': value};
}

/// Outcome of one resolution attempt. Every non-success keeps the conflict and
/// both versions; nothing is retried automatically.
enum SyncConflictResolveOutcome {
  resolved,
  stale, // 409: stale or concurrent resolution — reload and review
  forbidden, // 403: resolver authority no longer held
  notFound, // 404
  notRecorded, // timeout / network / unexpected — choice not recorded
  notPermitted, // release profile denies the effect
}
