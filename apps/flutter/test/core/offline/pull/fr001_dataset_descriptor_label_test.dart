// FR-001 (BP-OFFLINE-PRELOAD-001): partial, expired, revoked, capped and
// first-run-offline datasets are UNAVAILABLE or STALE with a reason, never
// complete or current. Written, not run (owner order 2026-11-10).
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/dataset_label.dart';
import 'package:brightpath/core/offline/pull/journey_descriptor.dart';
import 'package:brightpath/core/offline/pull/pull_stores.dart';
import 'package:flutter_test/flutter_test.dart';

import 'pull_fakes.dart';

final observed = DateTime.utc(2026, 11, 1, 8);
final now = DateTime.utc(2026, 11, 1, 9);

StoredDataset stored(Map<String, dynamic> json, {String? lock}) =>
    StoredDataset(
      partitionKey: partition().key,
      descriptor: DatasetDescriptor.tryParse(json),
      custody: null,
      lockReason: lock,
    );

DatasetLabel label(StoredDataset? s, {bool online = true, String? lease}) =>
    labelDataset(
      stored: s,
      journey: staffPreloadJourney,
      online: online,
      leaseRefusal: lease,
      wallNow: now,
    );

void main() {
  test('first-run offline is UNAVAILABLE with FIRST_RUN_OFFLINE', () {
    final l = label(null, online: false);
    expect(l.state, DatasetDisplayState.unavailable);
    expect(l.reasons, [reasonFirstRunOffline]);
    expect(l.isComplete, isFalse);
  });

  test('a partial page is never complete', () {
    final l = label(
      stored(
        descriptorJson(
          status: 'UNAVAILABLE',
          completeness: 'PARTIAL',
          reasons: ['PARTIAL_PAGE'],
          observedAt: observed,
        ),
      ),
    );
    expect(l.state, DatasetDisplayState.unavailable);
    expect(l.reasons, contains('PARTIAL_PAGE'));
  });

  test('a revoked scope is STALE with its reason', () {
    final l = label(
      stored(
        descriptorJson(
          status: 'STALE',
          completeness: 'PARTIAL',
          reasons: ['SCOPE_REVOKED'],
          observedAt: observed,
        ),
      ),
    );
    expect(l.state, DatasetDisplayState.stale);
    expect(l.reasons, ['SCOPE_REVOKED']);
  });

  test('capacity pressure and a cursor gap are never current', () {
    for (final reason in ['CAPACITY_CAP_REACHED', 'CURSOR_GAP']) {
      final l = label(
        stored(
          descriptorJson(
            status: reason == 'CURSOR_GAP' ? 'STALE' : 'UNAVAILABLE',
            completeness: 'PARTIAL',
            reasons: [reason],
            observedAt: observed,
          ),
        ),
      );
      expect(l.isComplete, isFalse, reason: reason);
      expect(l.reasons, contains(reason));
    }
  });

  test('an expired descriptor is STALE even if the server said AVAILABLE', () {
    final l = label(
      stored(
        descriptorJson(
          observedAt: observed,
          expiresAt: now.subtract(const Duration(minutes: 1)),
        ),
      ),
    );
    expect(l.state, DatasetDisplayState.stale);
    expect(l.reasons, ['LEASE_EXPIRED']);
  });

  test('no expiry policy is UNAVAILABLE, never complete', () {
    final l = label(stored(descriptorJson(observedAt: observed)));
    expect(l.state, DatasetDisplayState.unavailable);
    expect(l.reasons, ['EXPIRY_POLICY_UNSET']);
  });

  test('a locked partition is STALE with the lock reason', () {
    final l = label(
      stored(
        descriptorJson(
          observedAt: observed,
          expiresAt: now.add(const Duration(days: 1)),
        ),
        lock: 'SYNC.LEASE.REVOKED',
      ),
    );
    expect(l.state, DatasetDisplayState.stale);
    expect(l.reasons, ['SYNC.LEASE.REVOKED']);
  });

  test('a malformed descriptor never parses as complete', () {
    final json = descriptorJson(observedAt: observed)..remove('completeness');
    expect(DatasetDescriptor.tryParse(json), isNull);
    expect(label(stored(json)).state, DatasetDisplayState.unavailable);
  });

  test('only a complete, unexpired, admitted descriptor is complete as of', () {
    final l = label(
      stored(
        descriptorJson(
          observedAt: observed,
          expiresAt: now.add(const Duration(days: 1)),
        ),
      ),
    );
    expect(l.state, DatasetDisplayState.completeAsOf);
    expect(l.observedAt, observed);
  });
}
