import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/timetable_dao.dart';

/// Offline cache helpers for the timetable feed. The [CachedTimetableSlots]
/// table stores each API row as a JSON `data` blob keyed by its `id`, so the
/// screen can render the last-synced schedule when the device is offline
/// (CLAUDE.md rule 6 — offline-first is mandatory for native app screens).

/// True when [e] is a connectivity failure (no network) rather than a real
/// server error — the case where serving the cached schedule is correct.
bool isOfflineDioError(Object e) =>
    e is DioException &&
    (e.type == DioExceptionType.connectionError ||
        e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.receiveTimeout);

/// Persist the freshly-fetched timetable rows, keyed by their `id`, so a later
/// offline load can serve them. Rows without an id are skipped.
Future<void> cacheTimetableRows(
  TimetableDao dao,
  String tenantId,
  List<Map<String, dynamic>> rows,
) async {
  final companions = <CachedTimetableSlotsCompanion>[];
  for (final row in rows) {
    final id = row['id']?.toString();
    if (id == null || id.isEmpty) continue;
    companions.add(
      CachedTimetableSlotsCompanion(
        id: Value(id),
        data: Value(jsonEncode(row)),
        tenantId: Value(tenantId),
        syncedAt: Value(DateTime.now().toUtc()),
      ),
    );
  }
  // R64: full REPLACE, not upsert-only — evict slots the server no longer
  // returns (deleted/rescheduled) so the offline schedule never shows ghost
  // slots. Called after a successful fetch, so an empty feed correctly clears
  // the cache (the tenant genuinely has no slots).
  await dao.replaceForTenant(tenantId, companions);
}

/// Read the last-synced timetable for [tenantId] from the offline cache,
/// decoding each stored JSON row. Unreadable rows are skipped.
Future<List<Map<String, dynamic>>> readCachedTimetable(
  TimetableDao dao,
  String tenantId,
) async {
  final rows = await dao.getAllForTenant(tenantId);
  final out = <Map<String, dynamic>>[];
  for (final row in rows) {
    try {
      out.add(jsonDecode(row.data) as Map<String, dynamic>);
    } catch (_) {
      // Skip an unreadable cache row rather than failing the whole load.
    }
  }
  return out;
}
