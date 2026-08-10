import 'dart:convert';

import 'package:drift/drift.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/database/app_database.dart' hide SyncOperation;
import '../../../core/database/daos/grades_dao.dart';
import '../../../core/database/database_provider.dart';
import '../../../core/offline/sync_operation.dart';
import '../../../core/offline/sync_service.dart';
import 'grade_pending_overlay.dart';
import '../models/grade_entry.dart';
import '../providers/grade_base_versions.dart';

class CachedAssessmentCatalog {
  final List<AssessmentInfo> assessments;

  const CachedAssessmentCatalog(this.assessments);
}

class GradeEntrySnapshot {
  final List<GradeEntryModel> entries;
  final Map<String, String> sectionByStudent;
  final Map<String, GradeBaseRow> baseVersions;

  const GradeEntrySnapshot({
    required this.entries,
    required this.sectionByStudent,
    required this.baseVersions,
  });
}

/// SQLite-backed grade-entry cache isolated by tenant and authenticated user.
class GradeEntrySnapshotCache {
  final GradesDao _dao;
  final String _tenantId;
  final String _userId;
  final Iterable<SyncOperation> Function()? _pendingOperations;

  const GradeEntrySnapshotCache(
    this._dao, {
    required String tenantId,
    required String userId,
    Iterable<SyncOperation> Function()? pendingOperations,
  })  : _tenantId = tenantId,
        _userId = userId,
        _pendingOperations = pendingOperations;

  String _catalogScope(String classId) =>
      'grade-entry:$_userId:$classId:assessments';

  String _snapshotScope(String classId, String assessmentId) =>
      'grade-entry:$_userId:$classId:$assessmentId';

  Future<void> writeAssessments(
    String classId,
    List<AssessmentInfo> assessments,
  ) =>
      _write(
        _catalogScope(classId),
        {
          'kind': 'assessment-catalog',
          'assessments': assessments.map((item) => item.toJson()).toList(),
        },
      );

  Future<CachedAssessmentCatalog?> readAssessments(String classId) async {
    final payload = await _read(_catalogScope(classId));
    final rows = payload?['assessments'];
    if (rows is! List) return null;
    return CachedAssessmentCatalog([
      for (final row in rows)
        if (row is Map) AssessmentInfo.fromJson(Map<String, dynamic>.from(row)),
    ]);
  }

  Future<void> writeSnapshot(
    String classId,
    String assessmentId,
    GradeEntrySnapshot snapshot,
  ) =>
      _write(
        _snapshotScope(classId, assessmentId),
        {
          'kind': 'grade-entry-snapshot',
          'entries': [
            for (final entry in snapshot.entries)
              {
                'student_id': entry.studentId,
                'student_name': entry.studentName,
                'admission_number': entry.admissionNumber,
                'marks_obtained': entry.marksObtained,
                'max_marks': entry.maxMarks,
                'letter_grade': entry.letterGrade,
                'remarks': entry.remarks,
              },
          ],
          'sections': snapshot.sectionByStudent,
          'base_versions': {
            for (final item in snapshot.baseVersions.entries)
              item.key: {
                'updated_at': item.value.updatedAt,
                'marks': item.value.marks,
                'remarks': item.value.remarks,
              },
          },
        },
      );

  Future<GradeEntrySnapshot?> readSnapshot(
    String classId,
    String assessmentId,
    double defaultMaxMarks,
  ) async {
    final payload = await _read(_snapshotScope(classId, assessmentId));
    final rawEntries = payload?['entries'];
    final rawSections = payload?['sections'];
    final rawBases = payload?['base_versions'];
    if (rawEntries is! List || rawSections is! Map || rawBases is! Map) {
      return null;
    }
    final entries = <GradeEntryModel>[];
    for (final row in rawEntries) {
      if (row is! Map) continue;
      final json = Map<String, dynamic>.from(row);
      final maxMarks =
          gradeEntryNum(json['max_marks'])?.toDouble() ?? defaultMaxMarks;
      entries.add(GradeEntryModel.fromJson(json, maxMarks: maxMarks));
    }
    final sections = <String, String>{};
    for (final item in rawSections.entries) {
      if (item.value is String) {
        sections[item.key.toString()] = item.value as String;
      }
    }
    final bases = <String, GradeBaseRow>{};
    for (final item in rawBases.entries) {
      final row = item.value;
      if (row is! Map || row['updated_at'] is! String) continue;
      bases[item.key.toString()] = GradeBaseRow(
        updatedAt: row['updated_at'] as String,
        marks: gradeEntryNum(row['marks'])?.toDouble(),
        remarks: row['remarks'] as String?,
      );
    }
    return GradeEntrySnapshot(
      entries: overlayPendingGradeEntries(
        entries: entries,
        operations: _pendingOperations?.call() ?? const [],
        tenantId: _tenantId,
        userId: _userId,
        assessmentId: assessmentId,
      ),
      sectionByStudent: sections,
      baseVersions: bases,
    );
  }

  Future<void> _write(String scope, Map<String, dynamic> payload) =>
      _dao.replaceForScope(
        _tenantId,
        scope,
        [
          CachedGradesCompanion(
            id: Value('$_tenantId:$scope'),
            data: Value(jsonEncode(payload)),
            tenantId: Value(_tenantId),
            feedScope: Value(scope),
            syncedAt: Value(DateTime.now().toUtc()),
          ),
        ],
      );

  Future<Map<String, dynamic>?> _read(String scope) async {
    final rows = await _dao.getForScope(_tenantId, scope);
    if (rows.isEmpty) return null;
    try {
      return jsonDecode(rows.single.data) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }
}

final gradeEntrySnapshotCacheProvider =
    Provider<GradeEntrySnapshotCache?>((ref) {
  final auth = ref.watch(authProvider);
  final tenantId = auth.tenantId;
  final userId = auth.user?.id;
  if (tenantId == null || userId == null) return null;
  return GradeEntrySnapshotCache(
    ref.watch(gradesDaoProvider),
    tenantId: tenantId,
    userId: userId,
    pendingOperations: () => ref.read(syncQueueProvider).all,
  );
});
