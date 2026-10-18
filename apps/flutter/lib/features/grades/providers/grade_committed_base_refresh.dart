import '../../../core/api/api_client.dart';
import '../../../core/offline/cache_refresh_contract.dart';
import '../data/grade_entry_snapshot_cache.dart';
import '../models/grade_entry.dart';
import 'grade_base_versions.dart';

class CommittedGradeBaseRefresh {
  final Map<String, GradeBaseRow>? baseVersions;
  final String? errorMessage;
  final bool superseded;

  const CommittedGradeBaseRefresh._(
    this.baseVersions,
    this.errorMessage,
    this.superseded,
  );

  bool get success => baseVersions != null;

  const CommittedGradeBaseRefresh.success(Map<String, GradeBaseRow> versions)
      : this._(versions, null, false);

  const CommittedGradeBaseRefresh.failure(String message)
      : this._(null, message, false);

  const CommittedGradeBaseRefresh.superseded() : this._(null, null, true);
}

/// Re-reads authoritative versions after accepted online writes and persists a
/// server-shaped editing snapshot. Queued rows are represented by their queue
/// overlay, never copied into the raw server cache as if already committed.
Future<CommittedGradeBaseRefresh> refreshCommittedGradeBases({
  required ApiClient api,
  required GradeEntrySnapshotCache? cache,
  required String classId,
  required String assessmentId,
  required Set<String> committedStudentIds,
  required List<GradeEntryModel> rosterEntries,
  required Map<String, String> sectionByStudent,
  required CacheLoadToken loadToken,
}) async {
  if (committedStudentIds.isEmpty) {
    return const CommittedGradeBaseRefresh.success({});
  }
  if (cache == null) {
    return const CommittedGradeBaseRefresh.failure(
      'Grades reached the server, but their offline snapshot is unavailable. '
      'Reload this assessment before editing again.',
    );
  }
  final versions = await fetchGradeBaseVersions(api, assessmentId);
  if (versions == null) {
    return const CommittedGradeBaseRefresh.failure(
      'Grades reached the server, but their new versions could not be loaded. '
      'Reload this assessment before editing again.',
    );
  }
  final missing = committedStudentIds.difference(versions.keys.toSet());
  if (missing.isNotEmpty) {
    return CommittedGradeBaseRefresh.failure(
      'Grades reached the server, but ${missing.length} accepted row(s) had no '
      'server version. Reload this assessment before editing again.',
    );
  }
  final serverEntries = [
    for (final entry in rosterEntries)
      _entryFromServer(entry, versions[entry.studentId]),
  ];
  final snapshot = GradeEntrySnapshot(
    entries: serverEntries,
    sectionByStudent: sectionByStudent,
    baseVersions: versions,
  );
  try {
    final outcome = await applyAuthoritativeSnapshot<GradeEntrySnapshot>(
      requestSucceeded: true,
      responseIsPartialOrCapped: false,
      serverRows: [snapshot],
      keyOf: (_) => assessmentId,
      coveredRange: entireCacheScope,
      loadToken: loadToken,
      readCached: () async => const [],
      upsertRows: (_) async {},
      replaceRows: (rows) => cache.writeSnapshot(
        classId,
        assessmentId,
        rows.single,
      ),
    );
    if (outcome == CacheApplyOutcome.ignoredStaleLoad) {
      return const CommittedGradeBaseRefresh.superseded();
    }
  } catch (_) {
    return const CommittedGradeBaseRefresh.failure(
      'Grades reached the server, but their offline snapshot could not be '
      'updated. Reload this assessment before editing again.',
    );
  }
  return CommittedGradeBaseRefresh.success(versions);
}

/// Rebuilds one roster row from the authoritative server row. The letter comes
/// from the server's tenant-scale value, never from a locally recomputed A-F
/// ladder: this entry is persisted into the offline snapshot, so a fabricated
/// letter would be shown again on every later offline open.
GradeEntryModel _entryFromServer(
  GradeEntryModel roster,
  GradeBaseRow? row,
) =>
    GradeEntryModel(
      studentId: roster.studentId,
      studentName: roster.studentName,
      admissionNumber: roster.admissionNumber,
      maxMarks: roster.maxMarks,
      marksObtained: row?.marks,
      letterGrade: row?.marks == null ? null : row?.letterGrade,
      remarks: row?.remarks,
    );
