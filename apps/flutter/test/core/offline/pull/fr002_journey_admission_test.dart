// FR-002 (BP-OFFLINE-PRELOAD-001): a preload or queue does not activate when
// the journey descriptor lacks schema, queue bound, revocation policy or reset
// behaviour; a complete compatible descriptor displays freshness and the
// device-loss boundary. Written, not run (owner order 2026-11-10).
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/dataset_label.dart';
import 'package:brightpath/core/offline/pull/journey_descriptor.dart';
import 'package:brightpath/core/offline/pull/pull_stores.dart';
import 'package:flutter_test/flutter_test.dart';

import 'pull_fakes.dart';

OfflineJourneyDescriptor without(JourneyField f) => OfflineJourneyDescriptor(
      journeyId: 'staff_offline_preload',
      descriptorVersion: 1,
      schemaVersion: f == JourneyField.schemaVersion ? null : 1,
      queueBound: f == JourneyField.queueBound ? null : 1000,
      revocationPolicy:
          f == JourneyField.revocationPolicy ? ' ' : 'lock_on_next_observation',
      resetBehaviour: f == JourneyField.resetBehaviour ? null : 'purge',
      deviceLossBoundary: 'lost with the device',
    );

void main() {
  for (final field in JourneyField.values) {
    test('missing ${field.name} refuses activation', () {
      final admission = admitOfflineJourney(without(field));
      expect(admission.admitted, isFalse);
      expect(admission.missing, [field]);
      expect(
        () => assertJourneyAdmitted(without(field), 'j'),
        throwsA(isA<JourneyNotAdmitted>()),
      );
      final label = labelDataset(
        stored: null,
        journey: without(field),
        online: true,
        leaseRefusal: null,
        wallNow: DateTime.utc(2026, 11, 1),
      );
      expect(label.state, DatasetDisplayState.unavailable);
      expect(label.reasons.first, reasonJourneyNotAdmitted);
    });
  }

  test('a null descriptor misses every field', () {
    expect(admitOfflineJourney(null).missing, JourneyField.values);
  });

  test('the staff preload journey mirrors the backend and is admitted', () {
    expect(admitOfflineJourney(staffPreloadJourney).admitted, isTrue);
    expect(admitOfflineJourney(offlinePackPullJourney).admitted, isTrue);
    expect(admittedJourneys.keys, ['staff_offline_preload']);
  });

  test('a complete compatible descriptor shows freshness and loss boundary',
      () {
    final observed = DateTime.utc(2026, 11, 1, 8);
    final label = labelDataset(
      stored: StoredDataset(
        partitionKey: partition().key,
        descriptor: DatasetDescriptor.tryParse(
          descriptorJson(
            observedAt: observed,
            expiresAt: observed.add(const Duration(days: 1)),
          ),
        ),
        custody: null,
        lockReason: null,
      ),
      journey: staffPreloadJourney,
      online: true,
      leaseRefusal: null,
      wallNow: observed.add(const Duration(hours: 1)),
    );
    expect(label.isComplete, isTrue);
    expect(label.observedAt, observed);
    expect(label.deviceLossBoundary, staffPreloadJourney.deviceLossBoundary);
  });

  test('an incompatible schema version is not complete', () {
    final observed = DateTime.utc(2026, 11, 1, 8);
    final json = descriptorJson(
      observedAt: observed,
      expiresAt: observed.add(const Duration(days: 1)),
    )..['schema_version'] = 2;
    final label = labelDataset(
      stored: StoredDataset(
        partitionKey: 'k',
        descriptor: DatasetDescriptor.tryParse(json),
        custody: null,
        lockReason: null,
      ),
      journey: staffPreloadJourney,
      online: true,
      leaseRefusal: null,
      wallNow: observed,
    );
    expect(label.reasons, ['SCHEMA_INCOMPATIBLE']);
    expect(label.deviceLossBoundary, isNull);
  });
}
