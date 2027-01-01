part of 'attendance_snapshot_cache.dart';

Map<String, dynamic>? _migrateLegacySnapshot(Map<String, dynamic> legacy) {
  if (legacy[_knownAbsentKey] == true) {
    return {
      _knownAbsentKey: true,
      'create_fence': legacy['create_fence'] ?? attendanceAbsentCreateFence,
    };
  }
  return legacy.containsKey('updated_at') ? legacy : null;
}

Future<void> _writeSnapshot(
  AttendanceDao dao,
  String tenantId,
  String classId,
  String date,
  AttendanceDailySnapshot snapshot,
) {
  final knownAbsent = snapshot.baseUpdatedAt == attendanceAbsentCreateFence &&
      snapshot.studentStatuses.isEmpty;
  final payload = knownAbsent
      ? const {
          _knownAbsentKey: true,
          'create_fence': attendanceAbsentCreateFence,
        }
      : <String, dynamic>{
          if (snapshot.recordId != null) 'id': snapshot.recordId,
          'updated_at': snapshot.baseUpdatedAt,
          'attendance_entries': [
            for (final entry in snapshot.studentStatuses.entries)
              {'student_id': entry.key, 'status': entry.value},
          ],
        };
  return dao.upsertFromApi([
    CachedAttendanceRecordsCompanion(
      id: Value(_snapshotKey(tenantId, classId, date)),
      data: Value(
        jsonEncode(
          encodeVersionedCachePayload(
            version: _snapshotFormatVersion,
            payload: payload,
          ),
        ),
      ),
      tenantId: Value(tenantId),
      syncedAt: Value(DateTime.now().toUtc()),
    ),
  ]);
}
