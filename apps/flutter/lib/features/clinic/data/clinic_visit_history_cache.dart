import 'dart:convert';

import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/clinic_visits_dao.dart';
import '../models/clinic_visit.dart';

/// Durable, owner-scoped read model for committed and locally queued visits.
class ClinicVisitHistoryCache {
  final ClinicVisitsDao _dao;

  const ClinicVisitHistoryCache(this._dao);

  Future<void> store({
    required String tenantId,
    required String userId,
    required Iterable<ClinicVisit> visits,
  }) async {
    final syncedAt = DateTime.now().toUtc();
    await _dao.upsertAll([
      for (final visit in visits)
        if (visit.id.isNotEmpty)
          CachedClinicVisitsCompanion(
            id: Value(visit.id),
            data: Value(jsonEncode(visit.toJson())),
            tenantId: Value(tenantId),
            userId: Value(userId),
            syncedAt: Value(syncedAt),
          ),
    ]);
  }

  Future<List<ClinicVisit>> read({
    required String tenantId,
    required String userId,
  }) async {
    final visits = <ClinicVisit>[];
    for (final row in await _dao.getAllForOwner(tenantId, userId)) {
      try {
        visits.add(
          ClinicVisit.fromJson(
            jsonDecode(row.data) as Map<String, dynamic>,
          ),
        );
      } catch (_) {
        // One corrupt cache row must not hide the remaining medical history.
      }
    }
    visits.sort((a, b) => _sortInstant(b).compareTo(_sortInstant(a)));
    return visits;
  }
}

DateTime _sortInstant(ClinicVisit visit) =>
    DateTime.tryParse(visit.createdAt ?? '') ??
    DateTime.tryParse(
        '${visit.visitDate ?? ''}T${visit.visitTime ?? '00:00'}') ??
    DateTime.fromMillisecondsSinceEpoch(0);
