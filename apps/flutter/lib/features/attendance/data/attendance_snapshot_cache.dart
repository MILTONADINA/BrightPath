import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/attendance_dao.dart';
import '../../../core/offline/cache_refresh_contract.dart';

part 'attendance_snapshot_persistence.dart';

const _validStatuses = {'present', 'absent', 'late', 'excused'};
const _knownAbsentKey = 'known_absent';
const _snapshotFormatVersion = 1;
const attendanceAbsentCreateFence = '1970-01-01T00:00:00.000Z';

class AttendanceDailySnapshot {
  /// Server row version, or [attendanceAbsentCreateFence] after an
  /// authoritative empty response. The sentinel is older than every real row:
  /// if another device creates the class/day before replay, the backend's
  /// atomic version check returns 409 instead of overwriting that device.
  final String baseUpdatedAt;
  final Map<String, String> studentStatuses;

  /// The server register's id. Null for a known-absent day and for a cache
  /// written before the id was kept.
  final String? recordId;

  const AttendanceDailySnapshot({
    required this.baseUpdatedAt,
    required this.studentStatuses,
    this.recordId,
  });

  const AttendanceDailySnapshot.knownAbsent()
      : baseUpdatedAt = attendanceAbsentCreateFence,
        studentStatuses = const {},
        recordId = null;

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
      recordId: record['id']?.toString(),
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
  final token = beginScopedCacheLoad('attendance:$tenantId:$classId:$date');
  try {
    await applyAttendanceSnapshotResponse(
      dao: dao,
      tenantId: tenantId,
      classId: classId,
      date: date,
      requestSucceeded: true,
      serverSnapshot: snapshot,
      loadToken: token,
    );
  } finally {
    token.invalidate();
  }
}

/// Persists a successful empty server result. The legacy function name is kept
/// for callers, but deleting this row would collapse "known absent" into
/// "unknown" and incorrectly block a teacher's first offline mark.
Future<void> clearAttendanceSnapshot(
  AttendanceDao dao,
  String tenantId,
  String classId,
  String date,
) async {
  final token = beginScopedCacheLoad('attendance:$tenantId:$classId:$date');
  try {
    await applyAttendanceSnapshotResponse(
      dao: dao,
      tenantId: tenantId,
      classId: classId,
      date: date,
      requestSucceeded: true,
      serverSnapshot: null,
      loadToken: token,
    );
  } finally {
    token.invalidate();
  }
}

Future<CacheApplyOutcome> applyAttendanceSnapshotResponse({
  required AttendanceDao dao,
  required String tenantId,
  required String classId,
  required String date,
  required bool requestSucceeded,
  required AttendanceDailySnapshot? serverSnapshot,
  required CacheLoadToken loadToken,
}) {
  final snapshot =
      serverSnapshot ?? const AttendanceDailySnapshot.knownAbsent();
  return applyAuthoritativeSnapshot<AttendanceDailySnapshot>(
    requestSucceeded: requestSucceeded,
    responseIsPartialOrCapped: false,
    serverRows: [snapshot],
    keyOf: (_) => _snapshotKey(tenantId, classId, date),
    coveredRange: entireCacheScope,
    loadToken: loadToken,
    readCached: () async {
      final cached = await readCachedAttendanceSnapshot(
        dao,
        tenantId,
        classId,
        date,
      );
      return cached == null ? const [] : [cached];
    },
    upsertRows: (rows) => _writeSnapshot(
      dao,
      tenantId,
      classId,
      date,
      rows.single,
    ),
    replaceRows: (rows) => _writeSnapshot(
      dao,
      tenantId,
      classId,
      date,
      rows.single,
    ),
  );
}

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
    final decoded = jsonDecode(row.data);
    if (decoded is! Map) return null;
    final record = decodeVersionedCachePayload(
      record: Map<String, dynamic>.from(decoded),
      currentVersion: _snapshotFormatVersion,
      migrateLegacy: _migrateLegacySnapshot,
    );
    if (record == null) return null;
    if (record[_knownAbsentKey] == true) {
      if (record['create_fence'] != attendanceAbsentCreateFence) return null;
      return const AttendanceDailySnapshot.knownAbsent();
    }
    return AttendanceDailySnapshot.fromRecord(record);
  } catch (_) {
    return null;
  }
}
