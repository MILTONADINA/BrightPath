import 'package:flutter/foundation.dart';

import '../../../core/api/api_client.dart';
import '../../../core/offline/offline_error.dart';
import '../data/grade_entry_snapshot_cache.dart';
import '../models/grade_entry.dart';
import 'grade_assessment_loader.dart';
import 'grade_base_versions.dart';
import 'grade_roster_loader.dart';

Future<List<AssessmentInfo>> loadGradeAssessmentsOfflineFirst({
  required ApiClient api,
  required GradeEntrySnapshotCache? cache,
  required String classId,
  required bool isOnline,
  bool Function()? canWriteCache,
}) async {
  if (!isOnline) {
    final cached = await _readAssessments(cache, classId);
    if (cached != null) return cached.assessments;
    // Connectivity can report a false negative. With no cache, still try the
    // API once so an available backend can seed the first offline snapshot.
  }
  try {
    final assessments = await loadGradeAssessmentsForClass(api, classId);
    if (canWriteCache?.call() ?? true) {
      await _writeBestEffort(
        () => cache?.writeAssessments(classId, assessments),
      );
    }
    return assessments;
  } catch (error, stackTrace) {
    if (!isOfflineDioError(error)) {
      Error.throwWithStackTrace(error, stackTrace);
    }
    final cached = await _readAssessments(cache, classId);
    if (cached != null) return cached.assessments;
    Error.throwWithStackTrace(error, stackTrace);
  }
}

Future<GradeEntrySnapshot?> loadGradeEntrySnapshotOfflineFirst({
  required ApiClient api,
  required GradeEntrySnapshotCache? cache,
  required String classId,
  required AssessmentInfo assessment,
  required bool isOnline,
  bool Function()? canWriteCache,
}) async {
  if (!isOnline) {
    final cached = await _readSnapshot(cache, classId, assessment);
    if (cached != null) return cached;
  }
  try {
    // F-023: the base-version pages and roster form one atomic editing
    // snapshot. Never cache or expose only one side of that pair.
    final bases = await fetchGradeBaseVersions(api, assessment.id);
    if (bases == null) return await _readSnapshot(cache, classId, assessment);
    final roster = await prepareCompleteGradeRoster(
      api,
      classId,
      assessment.maxMarks,
      assessmentId: assessment.id,
      assessmentTermId: assessment.termId,
      baseRows: bases,
    );
    final snapshot = GradeEntrySnapshot(
      entries: roster.entries,
      sectionByStudent: roster.sectionByStudent,
      baseVersions: bases,
    );
    if (canWriteCache?.call() ?? true) {
      await _writeBestEffort(
        () => cache?.writeSnapshot(classId, assessment.id, snapshot),
      );
    }
    return snapshot;
  } catch (error, stackTrace) {
    if (!isOfflineDioError(error)) {
      Error.throwWithStackTrace(error, stackTrace);
    }
    return _readSnapshot(cache, classId, assessment);
  }
}

Future<CachedAssessmentCatalog?> _readAssessments(
  GradeEntrySnapshotCache? cache,
  String classId,
) async {
  try {
    return await cache?.readAssessments(classId);
  } catch (error) {
    debugPrint('[Grades] assessment cache read failed: $error');
    return null;
  }
}

Future<GradeEntrySnapshot?> _readSnapshot(
  GradeEntrySnapshotCache? cache,
  String classId,
  AssessmentInfo assessment,
) async {
  try {
    return await cache?.readSnapshot(
      classId,
      assessment.id,
      assessment.maxMarks,
    );
  } catch (error) {
    debugPrint('[Grades] entry snapshot cache read failed: $error');
    return null;
  }
}

Future<void> _writeBestEffort(Future<void>? Function() write) async {
  try {
    await write();
  } catch (error) {
    debugPrint('[Grades] entry snapshot cache write failed: $error');
  }
}
