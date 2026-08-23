import 'clinic_api.dart';
import '../models/clinic_visit.dart';

const clinicVisitPageSize = 100;

/// Ceiling on the rows one snapshot load may materialise (INV-TRUTH-006).
///
/// This pager is exhaustive by design, and `clinicVisitsProvider` calls it with
/// neither `startDate` nor `endDate` — an all-time, tenant-wide read whose size
/// grows with tenant age, accumulated in RAM on a device CLAUDE.md targets at
/// 2GB. A completeness fix must not become an unbounded materialisation.
const clinicVisitSnapshotMaxRows = 2000;

/// Raised when a load would exceed [clinicVisitSnapshotMaxRows].
///
/// Exceeding the ceiling is reported, never silently truncated: a truncated
/// visit history is cached and rendered as the tenant's complete medical log,
/// which is exactly the "capped read published as the whole set" defect the
/// pager exists to prevent. The caller's answer is to bound the request (a
/// date range or a student), not to accept a prefix.
class ClinicVisitSnapshotTooLarge implements Exception {
  final int ceiling;

  const ClinicVisitSnapshotTooLarge(this.ceiling);

  @override
  String toString() =>
      'Clinic visit history exceeds the $ceiling-row load ceiling; '
      'narrow the date range.';
}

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
///
/// At most [maxRows] unique visits are materialised; a larger result throws
/// [ClinicVisitSnapshotTooLarge] instead of returning a silent prefix.
Future<List<ClinicVisit>> loadClinicVisitPages({
  required ClinicApi api,
  required ApplyClinicVisitRows applyRows,
  String? startDate,
  String? endDate,
  String? studentId,
  int maxRows = clinicVisitSnapshotMaxRows,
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
    if (snapshot.length > maxRows) {
      throw ClinicVisitSnapshotTooLarge(maxRows);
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
