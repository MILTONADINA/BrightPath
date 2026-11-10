import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/timetable_dao.dart';

const _feedSyncMarkerId = '__brightpath_feed_sync__';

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
  List<Map<String, dynamic>> rows, {
  String? feedScope,
}) async {
  final companions = <CachedTimetableSlotsCompanion>[];
  final syncedAt = DateTime.now().toUtc();
  // A successful empty response still needs a durable commit marker. Without
  // it, an offline reader cannot distinguish "synced and empty" from "never
  // synced", and stale rows can reappear after an authoritative empty result.
  companions.add(
    CachedTimetableSlotsCompanion(
      id: Value(_cacheId(_feedSyncMarkerId, feedScope)),
      data: const Value('{"_brightpath_feed_sync":true}'),
      tenantId: Value(tenantId),
      syncedAt: Value(syncedAt),
    ),
  );
  for (final row in rows) {
    final id = row['id']?.toString();
    if (id == null || id.isEmpty) continue;
    companions.add(
      CachedTimetableSlotsCompanion(
        // A timetable is role/user-specific. Prefixing the local cache key
        // prevents a direct same-tenant account replacement from serving the
        // previous student's or staff member's schedule while offline.
        id: Value(_cacheId(id, feedScope)),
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
  if (feedScope == null) {
    await dao.replaceForTenant(tenantId, companions);
  } else {
    await dao.replaceForFeedScope(tenantId, feedScope, companions);
  }
}

/// Read the last-synced timetable and its cache age for [tenantId].
///
/// There is deliberately no maximum age: refusing an old schedule would
/// strand a teacher with no daily reference during a prolonged outage. The UI
/// always exposes [TimetableFeed.cachedAt], so the teacher can judge the risk
/// instead of unknowingly acting on a days-old schedule.
Future<TimetableFeed> readCachedTimetable(
  TimetableDao dao,
  String tenantId, {
  String? feedScope,
}) async {
  final rows = await dao.getAllForTenant(tenantId);
  final prefix = feedScope == null ? null : '$feedScope::';
  DateTime? cachedAt;
  final out = <Map<String, dynamic>>[];
  for (final row in rows) {
    if (prefix != null && !row.id.startsWith(prefix)) continue;
    final syncedAt = row.syncedAt;
    if (syncedAt != null && (cachedAt == null || syncedAt.isAfter(cachedAt))) {
      cachedAt = syncedAt;
    }
    if (row.id == _feedSyncMarkerId ||
        row.id.endsWith('::$_feedSyncMarkerId')) {
      continue;
    }
    try {
      out.add(jsonDecode(row.data) as Map<String, dynamic>);
    } catch (_) {
      // Skip an unreadable cache row rather than failing the whole load.
    }
  }
  cachedAt ??= feedScope == null ? await dao.getLatestSyncedAt(tenantId) : null;
  return TimetableFeed(rows: out, cachedAt: cachedAt);
}

/// True when an authenticated server answer shows the caller's timetable
/// authority is gone: 401 (session or assignment expired) or 403 (assignment
/// revoked or school scope narrowed). A connectivity failure is never this.
bool isRevokedTimetableAuthority(Object error) {
  if (error is! DioException) return false;
  final status = error.response?.statusCode;
  return status == 401 || status == 403;
}

/// FR-018 lock/purge: drop every cached row of one feed scope once the server
/// has observed the revocation. The schedule is not kept offline past its
/// authority, and the next offline load finds nothing for this scope.
Future<void> purgeRevokedTimetableScope(
  TimetableDao dao,
  String tenantId,
  String feedScope,
) =>
    dao.replaceForFeedScope(tenantId, feedScope, const []);

String _cacheId(String serverId, String? feedScope) =>
    feedScope == null ? serverId : '$feedScope::$serverId';
