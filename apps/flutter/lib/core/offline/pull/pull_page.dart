import 'pull_partition.dart';
import 'sync_api_error.dart';

/// Tables a pull may request: the backend ALLOWED_READ_TABLES that also have
/// a reviewed row bound below. `staff` has no row bound in the repo, so it is
/// refused (deny by default) until a bound is decided.
///
/// Per-table row bound of one page, mirrored from the backend
/// PRELOAD_DATASET_ROW_CAPS (the reviewed low-end-device caps). A page above
/// its bound is never applied and never advances the checkpoint.
const pullRowBounds = <String, int>{
  'students': 1000,
  'classes': 500,
  'subjects': 500,
};

/// Cap on tombstone ids per table in one page (same order as the row bound).
const pullTombstoneBound = 1000;

/// One parsed POST /sync/offline-pack answer.
class PullPage {
  const PullPage({
    required this.upserts,
    required this.tombstones,
    required this.cursor,
    required this.partial,
    required this.failedTables,
  });

  final Map<String, List<Map<String, dynamic>>> upserts;
  final Map<String, List<String>> tombstones;

  /// Signed next cursor. Null on a partial answer: nothing may advance.
  final String? cursor;
  final bool partial;
  final List<String> failedTables;

  /// Strict parse; null on any malformed shape (treated as no progress).
  static PullPage? tryParse(Object? body) {
    final map = unwrapSuccess(body);
    if (map == null || map['data'] is! Map) return null;
    final upserts = <String, List<Map<String, dynamic>>>{};
    for (final entry in (map['data'] as Map).entries) {
      final rows = entry.value;
      if (entry.key is! String || rows is! List) return null;
      final parsed = <Map<String, dynamic>>[];
      for (final row in rows) {
        if (row is! Map || row['id'] is! String) return null;
        parsed.add(row.cast<String, dynamic>());
      }
      upserts[entry.key as String] = parsed;
    }
    final tombstones = <String, List<String>>{};
    final deletes = map['deletes'];
    if (deletes is Map) {
      for (final entry in deletes.entries) {
        final ids = entry.value;
        if (entry.key is! String || ids is! List) return null;
        if (ids.any((id) => id is! String)) return null;
        tombstones[entry.key as String] = ids.cast<String>();
      }
    }
    final partial = map['partial'] == true;
    final failed = map['failedTables'];
    final cursor = map['cursor'];
    if (!partial && cursor is! String) return null;
    return PullPage(
      upserts: upserts,
      tombstones: tombstones,
      cursor: partial ? null : cursor as String,
      partial: partial,
      failedTables:
          failed is List ? failed.map((t) => '$t').toList() : const [],
    );
  }

  /// Every table in the page was requested and is within its bound.
  bool withinBounds(Set<String> requested) {
    for (final entry in upserts.entries) {
      final bound = pullRowBounds[entry.key];
      if (!requested.contains(entry.key) || bound == null) return false;
      if (entry.value.length > bound) return false;
    }
    for (final entry in tombstones.entries) {
      if (!requested.contains(entry.key)) return false;
      if (entry.value.length > pullTombstoneBound) return false;
    }
    return true;
  }
}

/// Applies pulled rows to the partition's local projection. Called inside the
/// same local transaction as the checkpoint write. Every row and tombstone is
/// keyed by [partitionKey], so a tombstone can only remove a row of its own
/// partition and never grants or reveals another partition's rows.
abstract class PullPageSink {
  /// Tables this sink can store; a pull of any other table is refused.
  Set<String> get supportedTables;

  /// Removes every row of the partition (before a full/bootstrap pull, or on
  /// the reset behaviour), and the cursor that described those rows.
  Future<void> purgePartition(String partitionKey);

  /// Removes every row not owned by [keep]'s principal and tenant.
  Future<void> purgeOtherOwners(PullPartition keep);

  /// Idempotent upsert; replaying the same page is safe.
  Future<void> upsert(
    String partitionKey,
    String table,
    List<Map<String, dynamic>> rows,
  );

  Future<void> tombstone(String partitionKey, String table, List<String> ids);

  /// Called after the last write of a page, inside its transaction. Throws
  /// [PullProjectionRefusal] when the partition now exceeds an approved bound.
  Future<void> enforceBounds(String partitionKey);
}

/// A page the local store may not keep; the caller's transaction rolls back.
class PullProjectionRefusal implements Exception {
  const PullProjectionRefusal(this.reason);

  /// A dataset label reason code (dataset_descriptor.dart).
  final String reason;

  @override
  String toString() => 'PullProjectionRefusal($reason)';
}

/// A sink that can store nothing: every pull through it is refused before any
/// request is sent.
class DenyingPullPageSink implements PullPageSink {
  const DenyingPullPageSink();
  @override
  Set<String> get supportedTables => const {};
  @override
  Future<void> purgePartition(String partitionKey) async {}
  @override
  Future<void> purgeOtherOwners(PullPartition keep) async {}
  @override
  Future<void> enforceBounds(String partitionKey) async {}
  @override
  Future<void> upsert(
    String partitionKey,
    String table,
    List<Map<String, dynamic>> rows,
  ) =>
      throw UnsupportedError('No approved local projection for $table');
  @override
  Future<void> tombstone(String partitionKey, String table, List<String> ids) =>
      throw UnsupportedError('No approved local projection for $table');
}
