import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/grades_dao.dart';

const _feedMarkerKey = '_brightpath_grade_feed';
const _feedSchemaKey = '_brightpath_grade_feed_schema';
const _feedSchemaVersion = 2;

/// A nullable wrapper distinguishes "never synced" from a successfully synced
/// empty feed. Without it, an offline student with no grades sees an error.
class CachedGradeFeed {
  final List<Map<String, dynamic>> rows;

  const CachedGradeFeed(this.rows);
}

/// Persist the fully-renderable grade feed for a later offline read.
Future<void> cacheGradeRows(
  GradesDao dao,
  String tenantId,
  String feedScope,
  List<Map<String, dynamic>> rows,
) async {
  final syncedAt = DateTime.now().toUtc();
  final records = <CachedGradesCompanion>[
    CachedGradesCompanion(
      id: Value('$feedScope:__feed_marker__'),
      data: const Value(
        '{"$_feedMarkerKey":true,"$_feedSchemaKey":$_feedSchemaVersion}',
      ),
      tenantId: Value(tenantId),
      feedScope: Value(feedScope),
      syncedAt: Value(syncedAt),
    ),
    for (final row in rows)
      if ((row['id']?.toString() ?? '').isNotEmpty)
        CachedGradesCompanion(
          id: Value('$feedScope:${row['id']}'),
          data: Value(jsonEncode(row)),
          tenantId: Value(tenantId),
          feedScope: Value(feedScope),
          syncedAt: Value(syncedAt),
        ),
  ];
  await dao.replaceForScope(tenantId, feedScope, records);
}

/// Decode one user's last successful grade feed. A malformed grade is skipped,
/// while the marker preserves a successful zero-row result.
Future<CachedGradeFeed?> readCachedGrades(
  GradesDao dao,
  String tenantId,
  String feedScope,
) async {
  final cached = await dao.getForScope(tenantId, feedScope);
  var hasMarker = false;
  final rows = <Map<String, dynamic>>[];
  for (final row in cached) {
    try {
      final decoded = jsonDecode(row.data) as Map<String, dynamic>;
      if (decoded[_feedMarkerKey] == true) {
        // Version 1 could contain the former fabricated 0/100 grade fallback.
        // Fail closed offline instead of displaying that stale invented value.
        hasMarker = decoded[_feedSchemaKey] == _feedSchemaVersion;
      } else {
        rows.add(decoded);
      }
    } catch (_) {
      // Keep every other usable grade visible.
    }
  }
  return hasMarker ? CachedGradeFeed(rows) : null;
}
