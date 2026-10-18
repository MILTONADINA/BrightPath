import 'dart:convert';

import 'package:drift/drift.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../core/database/app_database.dart';
import '../../../core/database/daos/grades_dao.dart';
import '../../../core/database/database_provider.dart';
import '../models/grade_scale.dart';

/// SQLite-backed tenant scale cache for authoritative offline grade entry.
class GradeScaleCache {
  final GradesDao _dao;
  final String _tenantId;
  final String _userId;
  final String? _organizationId;

  const GradeScaleCache(
    this._dao, {
    required String tenantId,
    required String userId,
    String? organizationId,
  })  : _tenantId = tenantId,
        _userId = userId,
        _organizationId = organizationId;

  String get _scope =>
      'grade-entry:$_userId:${_organizationId ?? 'no-organization'}:'
      'grading-scale';

  Future<void> write(List<GradeScaleBand> bands) => _dao.replaceForScope(
        _tenantId,
        _scope,
        [
          CachedGradesCompanion(
            id: Value('$_tenantId:$_scope'),
            data: Value(
              jsonEncode({
                'kind': 'grading-scale',
                'bands': bands.map((band) => band.toJson()).toList(),
              }),
            ),
            tenantId: Value(_tenantId),
            feedScope: Value(_scope),
            syncedAt: Value(DateTime.now().toUtc()),
          ),
        ],
      );

  Future<List<GradeScaleBand>?> read() async {
    final rows = await _dao.getForScope(_tenantId, _scope);
    if (rows.isEmpty) return null;
    try {
      final payload = jsonDecode(rows.single.data) as Map<String, dynamic>;
      final rawBands = payload['bands'];
      if (rawBands is! List) return null;
      return [
        for (final raw in rawBands)
          if (raw is Map)
            GradeScaleBand.fromJson(Map<String, dynamic>.from(raw)),
      ];
    } catch (_) {
      return null;
    }
  }
}

final gradeScaleCacheProvider = Provider<GradeScaleCache?>((ref) {
  final auth = ref.watch(authProvider);
  final tenantId = auth.tenantId;
  final userId = auth.user?.id;
  if (tenantId == null || userId == null) return null;
  return GradeScaleCache(
    ref.watch(gradesDaoProvider),
    tenantId: tenantId,
    userId: userId,
    organizationId: auth.organizationId,
  );
});
