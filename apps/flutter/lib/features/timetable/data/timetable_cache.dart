import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/timetable_dao.dart';

/// Offline cache helpers for the timetable feed. The [CachedTimetableSlots]
/// table stores each API row as a JSON `data` blob keyed by its `id`, so the
/// screen can render the last-synced schedule when the device is offline
/// (CLAUDE.md rule 6 — offline-first is mandatory for native app screens).

/// Timetable rows plus the timestamp that tells the UI they came from cache.
///
/// [cachedAt] is null for a live API response. Keeping source metadata beside
/// the rows prevents an offline schedule from looking deceptively live.
class TimetableFeed {
  const TimetableFeed({required this.rows, this.cachedAt});

  const TimetableFeed.live(this.rows) : cachedAt = null;

  const TimetableFeed.cached(this.rows, DateTime this.cachedAt);

  final List<Map<String, dynamic>> rows;
  final DateTime? cachedAt;

  bool get isFromCache => cachedAt != null;
}

/// Persist the freshly-fetched timetable rows, keyed by their `id`, so a later
/// offline load can serve them. Rows without an id are skipped.
Future<void> cacheTimetableRows(
  TimetableDao dao,
  String tenantId,
  List<Map<String, dynamic>> rows,
) async {
  final companions = <CachedTimetableSlotsCompanion>[];
  final syncedAt = DateTime.now().toUtc();
  for (final row in rows) {
    final id = row['id']?.toString();
    if (id == null || id.isEmpty) continue;
    companions.add(
      CachedTimetableSlotsCompanion(
        id: Value(id),
        data: Value(jsonEncode(row)),
        tenantId: Value(tenantId),
        syncedAt: Value(syncedAt),
      ),
    );
  }
  // R64: full REPLACE, not upsert-only — evict slots the server no longer
  // returns (deleted/rescheduled) so the offline schedule never shows ghost
  // slots. Called after a successful fetch, so an empty feed correctly clears
  // the cache (the tenant genuinely has no slots).
  await dao.replaceForTenant(tenantId, companions);
}

/// Read the last-synced timetable and its cache age for [tenantId].
///
/// There is deliberately no maximum age: refusing an old schedule would
/// strand a teacher with no daily reference during a prolonged outage. The UI
/// always exposes [TimetableFeed.cachedAt], so the teacher can judge the risk
/// instead of unknowingly acting on a days-old schedule.
Future<TimetableFeed> readCachedTimetable(
  TimetableDao dao,
  String tenantId,
) async {
  final rows = await dao.getAllForTenant(tenantId);
  final cachedAt = await dao.getLatestSyncedAt(tenantId);
  final out = <Map<String, dynamic>>[];
  for (final row in rows) {
    try {
      out.add(jsonDecode(row.data) as Map<String, dynamic>);
    } catch (_) {
      // Skip an unreadable cache row rather than failing the whole load.
    }
  }
  return TimetableFeed(rows: out, cachedAt: cachedAt);
}
