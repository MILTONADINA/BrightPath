import 'clinic_api.dart';
import '../models/clinic_visit.dart';

const clinicVisitPageSize = 100;

typedef ApplyClinicVisitRows = Future<void> Function(
  List<ClinicVisit> rows, {
  required bool responseIsPartialOrCapped,
});

/// Loads every authoritative page in order.
///
/// Intermediate pages are partial and may only be upserted. The final callback
/// receives the accumulated snapshot and is authoritative only when its exact
/// unique count agrees with `meta.total`. A legacy/malformed-metadata response
/// remains usable for display but is always partial and never prunes.
Future<List<ClinicVisit>> loadClinicVisitPages({
  required ClinicApi api,
  required ApplyClinicVisitRows applyRows,
  String? startDate,
  String? endDate,
  String? studentId,
}) async {
  final snapshot = <String, ClinicVisit>{};
  var pageNumber = 1;
  while (true) {
    final page = await api.fetchVisits(
      startDate: startDate,
      endDate: endDate,
      studentId: studentId,
      page: pageNumber,
      limit: clinicVisitPageSize,
    );
    for (final visit in page.data) {
      snapshot[visit.id] = visit;
    }

    final complete = page.completesSnapshot(snapshot.length);
    await applyRows(
      complete ? snapshot.values.toList(growable: false) : page.data,
      responseIsPartialOrCapped: !complete,
    );
    if (!page.canFetchNextPage) {
      return snapshot.values.toList(growable: false);
    }
    pageNumber++;
  }
}
