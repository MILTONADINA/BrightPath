/// Journey descriptor admission on the device (FR-002, BP-OFFLINE-PRELOAD-001,
/// BP-OFFLINE-JOURNEY-ADMISSION-001), mirroring
/// backend/src/offline/offline-journey-descriptor.ts. A preload or queue MUST
/// NOT activate unless the descriptor names a schema, a queue bound, a
/// revocation policy and a reset behaviour. Descriptors are reviewed code, not
/// server or user input.
library;

class OfflineJourneyDescriptor {
  const OfflineJourneyDescriptor({
    required this.journeyId,
    required this.descriptorVersion,
    required this.schemaVersion,
    required this.queueBound,
    required this.revocationPolicy,
    required this.resetBehaviour,
    required this.deviceLossBoundary,
  });

  final String journeyId;
  final int descriptorVersion;
  final int? schemaVersion;
  final int? queueBound;
  final String? revocationPolicy;
  final String? resetBehaviour;

  /// What is lost if the device or its key is lost before sync. Shown with a
  /// complete descriptor; it promises no recovery (BP-BLUEPRINT-0310/0484).
  final String deviceLossBoundary;
}

enum JourneyField {
  schemaVersion,
  queueBound,
  revocationPolicy,
  resetBehaviour
}

class JourneyAdmission {
  const JourneyAdmission(this.missing);
  final List<JourneyField> missing;
  bool get admitted => missing.isEmpty;
}

/// Pure admission check: reports every missing or invalid mandatory field.
JourneyAdmission admitOfflineJourney(OfflineJourneyDescriptor? d) {
  if (d == null) return const JourneyAdmission(JourneyField.values);
  final missing = <JourneyField>[];
  final schema = d.schemaVersion;
  final bound = d.queueBound;
  if (schema == null || schema < 1) missing.add(JourneyField.schemaVersion);
  if (bound == null || bound < 1) missing.add(JourneyField.queueBound);
  if ((d.revocationPolicy ?? '').trim().isEmpty) {
    missing.add(JourneyField.revocationPolicy);
  }
  if ((d.resetBehaviour ?? '').trim().isEmpty) {
    missing.add(JourneyField.resetBehaviour);
  }
  return JourneyAdmission(missing);
}

/// The staff preload journey, field for field the backend
/// STAFF_PRELOAD_JOURNEY_DESCRIPTOR. The server descriptor's schema version
/// must equal [schemaVersion] or the dataset is incompatible.
const staffPreloadJourney = OfflineJourneyDescriptor(
  journeyId: 'staff_offline_preload',
  descriptorVersion: 1,
  schemaVersion: 1,
  queueBound: 1000,
  revocationPolicy: 'lock_on_next_authenticated_observation',
  resetBehaviour: 'purge_approved_projection_on_logout_or_tenant_switch',
  deviceLossBoundary:
      'Data on this device is only what was downloaded at the time shown. '
      'If this device is lost or its key is lost before the next sync, '
      'anything not yet sent is lost and cannot be recovered from it.',
);

/// Closed list of journeys this build knows. A dataset id with no entry here
/// has no admitted journey and cannot preload or queue.
const admittedJourneys = <String, OfflineJourneyDescriptor>{
  'staff_offline_preload': staffPreloadJourney,
};

/// Journey for the cursor pull over POST /sync/offline-pack. It reuses the
/// staff preload policies; its queue bound is the per-page row bound.
const offlinePackPullJourney = OfflineJourneyDescriptor(
  journeyId: 'offline_pack_pull',
  descriptorVersion: 1,
  schemaVersion: 1,
  queueBound: 1000,
  revocationPolicy: 'lock_on_next_authenticated_observation',
  resetBehaviour: 'purge_approved_projection_on_logout_or_tenant_switch',
  deviceLossBoundary:
      'Pulled data is a copy as of the last applied page; nothing on this '
      'device survives its loss.',
);

/// Refusal raised before any activation when admission fails.
class JourneyNotAdmitted implements Exception {
  const JourneyNotAdmitted(this.journeyId, this.missing);
  final String journeyId;
  final List<JourneyField> missing;
  @override
  String toString() =>
      'JourneyNotAdmitted($journeyId, missing: ${missing.map((f) => f.name)})';
}

void assertJourneyAdmitted(OfflineJourneyDescriptor? d, String journeyId) {
  final admission = admitOfflineJourney(d);
  if (!admission.admitted) {
    throw JourneyNotAdmitted(journeyId, admission.missing);
  }
}
