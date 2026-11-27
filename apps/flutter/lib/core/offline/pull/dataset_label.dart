import 'dataset_descriptor.dart';
import 'journey_descriptor.dart';
import 'pull_stores.dart';

/// What the UI may say about one dataset (FR-001, FR-002).
enum DatasetDisplayState {
  /// Complete, compatible, unexpired, unlocked: shown "complete as of".
  completeAsOf,
  stale,
  unavailable,
}

class DatasetLabel {
  const DatasetLabel({
    required this.state,
    required this.reasons,
    this.observedAt,
    this.deviceLossBoundary,
  });

  final DatasetDisplayState state;
  final List<String> reasons;

  /// Freshness: the server observation instant (never "now").
  final DateTime? observedAt;

  /// Shown only with a complete compatible descriptor (FR-002).
  final String? deviceLossBoundary;

  bool get isComplete => state == DatasetDisplayState.completeAsOf;
}

DatasetLabel _unavailable(List<String> reasons, [DateTime? at]) => DatasetLabel(
      state: DatasetDisplayState.unavailable,
      reasons: reasons,
      observedAt: at,
    );

DatasetLabel _stale(List<String> reasons, [DateTime? at]) => DatasetLabel(
      state: DatasetDisplayState.stale,
      reasons: reasons,
      observedAt: at,
    );

/// Pure labelling. Anything short of a complete, compatible, unexpired,
/// lease-admitted, unlocked descriptor is UNAVAILABLE or STALE with reasons;
/// partial, expired, revoked, capped and first-run-offline are never complete.
DatasetLabel labelDataset({
  required StoredDataset? stored,
  required OfflineJourneyDescriptor? journey,
  required bool online,
  required String? leaseRefusal,
  required DateTime wallNow,
}) {
  final admission = admitOfflineJourney(journey);
  if (!admission.admitted) {
    return _unavailable([
      reasonJourneyNotAdmitted,
      ...admission.missing.map((f) => 'MISSING_${f.name}'),
    ]);
  }
  if (stored == null) {
    return _unavailable([online ? reasonNotPreloaded : reasonFirstRunOffline]);
  }
  final d = stored.descriptor;
  if (d == null) return _unavailable(const ['DESCRIPTOR_UNREADABLE']);
  if (stored.isLocked) return _stale([stored.lockReason!], d.observedAt);
  if (d.schemaVersion != journey!.schemaVersion ||
      d.datasetId != journey.journeyId) {
    return _unavailable(const ['SCHEMA_INCOMPATIBLE'], d.observedAt);
  }
  if (d.status != DatasetStatus.available || d.reasons.isNotEmpty) {
    final reasons = d.reasons.isEmpty ? ['STATUS_${d.status.name}'] : d.reasons;
    return d.status == DatasetStatus.stale
        ? _stale(reasons, d.observedAt)
        : _unavailable(reasons, d.observedAt);
  }
  if (d.completeness != 'COMPLETE') {
    return _unavailable(const ['PARTIAL_PAGE'], d.observedAt);
  }
  final expiresAt = d.expiresAt;
  if (expiresAt == null) {
    return _unavailable(const ['EXPIRY_POLICY_UNSET'], d.observedAt);
  }
  if (!wallNow.toUtc().isBefore(expiresAt)) {
    return _stale(const ['LEASE_EXPIRED'], d.observedAt);
  }
  if ((d.revocationPolicy ?? '').trim().isEmpty) {
    return _unavailable(const ['REVOCATION_POLICY_UNSET'], d.observedAt);
  }
  // FR-001: a descriptor without its source version or capacity is not a
  // complete descriptor, so the dataset is never shown complete.
  if ((d.sourceVersion ?? '').trim().isEmpty) {
    return _unavailable(const ['SOURCE_VERSION_UNSET'], d.observedAt);
  }
  if (!d.declaresCapacity) {
    return _unavailable(const ['CAPACITY_UNSET'], d.observedAt);
  }
  if (leaseRefusal != null) return _stale([leaseRefusal], d.observedAt);
  return DatasetLabel(
    state: DatasetDisplayState.completeAsOf,
    reasons: const [],
    observedAt: d.observedAt,
    deviceLossBoundary: journey.deviceLossBoundary,
  );
}
