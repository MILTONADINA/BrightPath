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

class ClinicVisitSnapshotChanged implements Exception {
  const ClinicVisitSnapshotChanged();

  @override
  String toString() =>
      'Clinic visit history changed while loading; refresh the log.';
}

typedef ApplyClinicVisitRows = Future<void> Function(
  List<ClinicVisit> rows, {
  required bool responseIsPartialOrCapped,
});

/// Loads every authoritative page in order.
///
/// No page is installed until the complete, generation-consistent snapshot is
/// present. This matters when a later page exceeds [maxRows] or changes
/// generation: caching the earlier prefix would let a later offline open treat
/// work from a failed load as the tenant's medical history.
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
  String? snapshotVersion;
  while (true) {
    final page = await api.fetchVisits(
      startDate: startDate,
      endDate: endDate,
      studentId: studentId,
      page: pageNumber,
      limit: clinicVisitPageSize,
    );
    if (pageNumber == 1) {
      snapshotVersion = page.snapshotVersion;
    } else if (snapshotVersion == null ||
        page.snapshotVersion != snapshotVersion) {
      throw const ClinicVisitSnapshotChanged();
    }
    for (final visit in page.data) {
      snapshot[visit.id] = visit;
    }
    if (snapshot.length > maxRows) {
      throw ClinicVisitSnapshotTooLarge(maxRows);
    }

    final complete = page.completesSnapshot(snapshot.length);
    if (complete) {
      final rows = snapshot.values.toList(growable: false);
      await applyRows(rows, responseIsPartialOrCapped: false);
      return rows;
    }
    if (!page.canFetchNextPage) {
      // Legacy bare-list responses carry no pruning authority, but remain
      // usable as an explicitly partial additive refresh. Because earlier
      // pages are not installed, a ceiling/generation failure still writes
      // nothing from the failed multi-page load.
      final rows = snapshot.values.toList(growable: false);
      await applyRows(rows, responseIsPartialOrCapped: true);
      return rows;
    }
    pageNumber++;
  }
}
