import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/students_dao.dart';
import '../../../core/offline/cache_refresh_contract.dart';

/// Persist a class roster in the existing student cache.
///
/// Class membership is a typed column rather than part of the shared JSON blob:
/// clinic lookup rewrites that blob, which previously made the same student
/// disappear from an offline attendance roster.
Future<void> cacheAttendanceRoster(
  StudentsDao dao,
  String tenantId,
  String classId,
  List<Map<String, dynamic>> rows, {
  CacheLoadToken? loadToken,
}) async {
  final syncedAt = DateTime.now().toUtc();
  final companions = <CachedStudentsCompanion>[
    for (final row in rows)
      if ((row['id']?.toString() ?? '').isNotEmpty)
        CachedStudentsCompanion(
          id: Value(row['id'].toString()),
          data: Value(jsonEncode(row)),
          tenantId: Value(tenantId),
          classId: Value(classId),
          syncedAt: Value(syncedAt),
        ),
  ];
  if (loadToken != null && !loadToken.isCurrent) return;
  await dao.replaceRosterForClass(tenantId, classId, companions);
}

Future<List<Map<String, dynamic>>> readCachedAttendanceRoster(
  StudentsDao dao,
  String tenantId,
  String classId,
) async {
  final cached = await dao.getRosterForClass(tenantId, classId);
  final rows = <Map<String, dynamic>>[];
  for (final row in cached) {
    try {
      rows.add(jsonDecode(row.data) as Map<String, dynamic>);
    } catch (_) {
      // A corrupt cached student must not block the rest of an offline roster.
    }
  }
  return rows;
}
