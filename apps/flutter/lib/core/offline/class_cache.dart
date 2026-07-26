import 'dart:convert';

import 'package:drift/drift.dart';

import '../api/api_client.dart';
import '../api/self_scope.dart';
import '../database/app_database.dart';
import '../database/daos/classes_dao.dart';
import 'offline_error.dart';

/// Load the one canonical `/classes` feed for attendance and grade entry.
///
/// Sharing this helper prevents the two screens from drifting back to separate
/// network-only implementations that both strand a teacher in an offline room.
Future<List<Map<String, dynamic>>> loadClassesOfflineFirst({
  required ApiClient api,
  required ClassesDao dao,
  required String? tenantId,
}) async {
  try {
    final response = await api.get<dynamic>('/classes');
    final rows = unwrapList(response.data);
    if (tenantId != null) await cacheClassRows(dao, tenantId, rows);
    return rows;
  } on Object catch (error) {
    if (tenantId != null && isOfflineDioError(error)) {
      final cached = await readCachedClasses(dao, tenantId);
      if (cached.isNotEmpty) return cached;
    }
    rethrow;
  }
}

Future<void> cacheClassRows(
  ClassesDao dao,
  String tenantId,
  List<Map<String, dynamic>> rows,
) async {
  final syncedAt = DateTime.now().toUtc();
  final companions = <CachedClassesCompanion>[
    for (final row in rows)
      if ((row['id']?.toString() ?? '').isNotEmpty)
        CachedClassesCompanion(
          id: Value(row['id'].toString()),
          data: Value(jsonEncode(row)),
          tenantId: Value(tenantId),
          syncedAt: Value(syncedAt),
        ),
  ];
  await dao.replaceForTenant(tenantId, companions);
}

Future<List<Map<String, dynamic>>> readCachedClasses(
  ClassesDao dao,
  String tenantId,
) async {
  final cached = await dao.getAllForTenant(tenantId);
  final rows = <Map<String, dynamic>>[];
  for (final row in cached) {
    try {
      rows.add(jsonDecode(row.data) as Map<String, dynamic>);
    } catch (_) {
      // One damaged row must not hide all usable classes from an offline user.
    }
  }
  return rows;
}
