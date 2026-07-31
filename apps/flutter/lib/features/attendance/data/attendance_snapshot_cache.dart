import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/attendance_dao.dart';

const _validStatuses = {'present', 'absent', 'late', 'excused'};

class AttendanceDailySnapshot {
  final String baseUpdatedAt;
  final Map<String, String> studentStatuses;

  const AttendanceDailySnapshot({
    required this.baseUpdatedAt,
    required this.studentStatuses,
  });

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

Future<void> clearAttendanceSnapshot(
  AttendanceDao dao,
  String tenantId,
  String classId,
  String date,
) =>
    dao.deleteByIdForTenant(
      _snapshotKey(tenantId, classId, date),
      tenantId,
    );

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
    return AttendanceDailySnapshot.fromRecord(
      jsonDecode(row.data) as Map<String, dynamic>,
    );
  } catch (_) {
    return null;
  }
}
