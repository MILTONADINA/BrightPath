import 'package:flutter/foundation.dart';

/// Row field naming the server's stored conflict, when a refusal names one. The
/// review screen reads it; it is never part of a request.
const serverConflictIdField = '_conflict_id';

/// The server version a queued row was refused against (FR-021).
@immutable
final class ServerVersion {
  const ServerVersion({required this.updatedAt, this.record = const {}});

  /// The server row's `updated_at`, exactly as the server wrote it.
  final String updatedAt;

  /// The server's values for the fields the person authored.
  final Map<String, Object?> record;

  /// Null unless [updatedAt] is a readable time. Only the [authored] fields of
  /// [record] are kept, so both versions stay comparable and nothing else from
  /// the server is stored on the device. A register's lifecycle `status` is
  /// kept with its marks: it decides whether a mark can still change.
  static ServerVersion? of(
    Object? updatedAt, {
    Object? record,
    required Iterable<String> authored,
  }) {
    if (updatedAt is! String || DateTime.tryParse(updatedAt) == null) {
      return null;
    }
    final kept = <String, Object?>{};
    if (record is Map) {
      final wanted = {
        ...authored,
        if (authored.contains('entries')) 'status',
      };
      for (final key in wanted) {
        if (key.startsWith('_')) continue;
        final entries = record['attendance_entries'];
        if (key == 'entries' && entries is List) {
          kept[key] = [
            for (final entry in entries.whereType<Map<dynamic, dynamic>>())
              {
                'student_id': entry['student_id'],
                'status': entry['status'],
              },
          ];
        } else if (record.containsKey(key)) {
          kept[key] = record[key];
        }
      }
    }
    return ServerVersion(updatedAt: updatedAt, record: kept);
  }
}

/// A person's "keep mine" for one row against one server version (FR-020).
@immutable
final class ConflictResolution {
  const ConflictResolution({
    required this.resolvedBy,
    required this.resolvedAt,
    required this.serverVersion,
    this.authored = const {},
  });

  final String resolvedBy;

  /// Device time of the choice, in milliseconds since the epoch.
  final int resolvedAt;
  final String serverVersion;

  /// The version markers the row was authored with, before it was re-based.
  final Map<String, Object?> authored;
}

/// What a queued row knows about its conflict. A conflict is held for review
/// unless [resolution] names [server]'s exact version; no other rule lets a
/// queued row replace a newer server row.
@immutable
final class ConflictState {
  const ConflictState({this.server, this.resolution});

  static const held = ConflictState();

  /// The version observed when the row was last refused.
  final ServerVersion? server;

  /// The last recorded choice. It is kept when the server moves on.
  final ConflictResolution? resolution;

  /// Whether a recorded choice covers a replay built on [base].
  bool authorises(Object? base) =>
      base != null &&
      resolution?.serverVersion == base &&
      server?.updatedAt == base;

  /// The state after a refusal that observed [version] (null: none named).
  ConflictState observed(ServerVersion? version) =>
      ConflictState(server: version, resolution: resolution);
}
