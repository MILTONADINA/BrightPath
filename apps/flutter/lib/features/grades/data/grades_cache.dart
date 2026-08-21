import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/grades_dao.dart';
import '../domain/grade_numeric_values.dart';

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
  var hasCurrentMarker = false;
  var hasLegacyMarker = false;
  var legacyRowsHaveAuthority = true;
  final rows = <Map<String, dynamic>>[];
  for (final row in cached) {
    try {
      final decoded = jsonDecode(row.data) as Map<String, dynamic>;
      if (decoded[_feedMarkerKey] == true) {
        hasCurrentMarker = decoded[_feedSchemaKey] == _feedSchemaVersion;
        hasLegacyMarker = !decoded.containsKey(_feedSchemaKey);
      } else {
        rows.add(decoded);
        legacyRowsHaveAuthority &= _legacyRowRetainsRawNumbers(decoded);
      }
    } catch (_) {
      // Keep every other usable grade visible.
      legacyRowsHaveAuthority = false;
    }
  }
  if (hasCurrentMarker) return CachedGradeFeed(rows);
  // The preceding build wrote no schema key. Blanket rejection locked out
  // legitimate empty feeds and rows that retain their raw backend numerics.
  // Admit only those provably safe old shapes; derived-only 0/100 rows remain
  // rejected, so compatibility does not revive fabricated grades
  // (INV-SEC-003).
  if (hasLegacyMarker && legacyRowsHaveAuthority) {
    return CachedGradeFeed([
      for (final row in rows) _normalizeLegacyGradeRow(row),
    ]);
  }
  return null;
}

bool _legacyRowRetainsRawNumbers(Map<String, dynamic> row) {
  return _legacyRawNumericValues(row) != null;
}

Map<String, dynamic> _normalizeLegacyGradeRow(Map<String, dynamic> row) {
  final values = _legacyRawNumericValues(row)!;
  return {...row, 'score': values.score, 'total_marks': values.total};
}

GradeNumericValues? _legacyRawNumericValues(Map<String, dynamic> row) {
  final assessment = row['assessments'];
  return tryGradeNumericValues({
    'marks_obtained': row['marks_obtained'],
    'max_marks': row['max_marks'] ??
        (assessment is Map ? assessment['max_marks'] : null),
  });
}
