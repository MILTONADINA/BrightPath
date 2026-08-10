import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/attendance_dao.dart';

const _validStatuses = {'present', 'absent', 'late', 'excused'};
const _knownAbsentKey = 'known_absent';

class AttendanceDailySnapshot {
  /// Null only for an authoritative server response proving no daily record.
  final String? baseUpdatedAt;
  final Map<String, String> studentStatuses;

  const AttendanceDailySnapshot({
    required String baseUpdatedAt,
    required this.studentStatuses,
  }) : baseUpdatedAt = baseUpdatedAt;

  const AttendanceDailySnapshot.knownAbsent()
      : baseUpdatedAt = null,
        studentStatuses = const {};

  static AttendanceDailySnapshot? fromRecord(Map<String, dynamic> record) {
    final base = record['updated_at']?.toString() ?? '';
    final rawEntries = record['attendance_entries'];
    if (base.isEmpty || rawEntries is! List) return null;
    final statuses = <String, String>{};
    for (final raw in rawEntries) {
      if (raw is! Map) return null;
      final studentId = raw['student_id']?.toString() ?? '';
      final status = raw['status']?.toString() ?? '';
      if (studentId.isEmpty || !_validStatuses.contains(status)) return null;
      statuses[studentId] = status;
    }
    return AttendanceDailySnapshot(
      baseUpdatedAt: base,
      studentStatuses: statuses,
    );
  }
}

String _snapshotKey(String tenantId, String classId, String date) =>
    'daily:$tenantId:$classId:$date';

Future<void> cacheAttendanceSnapshot(
  AttendanceDao dao,
  String tenantId,
  String classId,
  String date,
  AttendanceDailySnapshot snapshot,
) async {
  final record = <String, dynamic>{
    'updated_at': snapshot.baseUpdatedAt,
    'attendance_entries': [
      for (final entry in snapshot.studentStatuses.entries)
        {'student_id': entry.key, 'status': entry.value},
    ],
  };
  await dao.upsertFromApi([
    CachedAttendanceRecordsCompanion(
      id: Value(_snapshotKey(tenantId, classId, date)),
      data: Value(jsonEncode(record)),
      tenantId: Value(tenantId),
      syncedAt: Value(DateTime.now().toUtc()),
    ),
  ]);
}

/// Persists a successful empty server result. The legacy function name is kept
/// for callers, but deleting this row would collapse "known absent" into
/// "unknown" and incorrectly block a teacher's first offline mark.
Future<void> clearAttendanceSnapshot(
  AttendanceDao dao,
  String tenantId,
  String classId,
  String date,
) =>
    dao.upsertFromApi([
      CachedAttendanceRecordsCompanion(
        id: Value(_snapshotKey(tenantId, classId, date)),
        data: Value(jsonEncode(const {_knownAbsentKey: true})),
        tenantId: Value(tenantId),
        syncedAt: Value(DateTime.now().toUtc()),
      ),
    ]);

Future<AttendanceDailySnapshot?> readCachedAttendanceSnapshot(
  AttendanceDao dao,
  String tenantId,
  String classId,
  String date,
) async {
  final row = await dao.getByIdForTenant(
    _snapshotKey(tenantId, classId, date),
    tenantId,
  );
  if (row == null) return null;
  try {
    final record = jsonDecode(row.data) as Map<String, dynamic>;
    if (record[_knownAbsentKey] == true) {
      return const AttendanceDailySnapshot.knownAbsent();
    }
    return AttendanceDailySnapshot.fromRecord(record);
  } catch (_) {
    return null;
  }
}
