// Regression tests for Finding F-024:
//   A corrupt persisted queue must NOT be wiped wholesale on one bad entry.
//   The list is decoded PER ENTRY: every op that parses is kept, the bad ones
//   are skipped, the raw corrupt payload is quarantined under
//   'sync_queue_corrupt', and a Sentry event is captured. Only when the
//   TOP-LEVEL JSON is unparseable do we fall back to a full reset (still
//   quarantined + captured).
import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';

import '../../helpers/fake_secure_storage.dart';

/// Records Sentry captures so we can assert telemetry fired.
class _CaptureSpy {
  final List<Object> errors = [];
  final List<Map<String, dynamic>?> extras = [];

  Future<void> call(Object error,
      {StackTrace? stackTrace, Map<String, dynamic>? extras,}) async {
    errors.add(error);
    this.extras.add(extras);
  }
}

/// A valid serialized op (round-trips through SyncOperation.fromJson).
Map<String, dynamic> _validOpJson(String id) => SyncFieldPayloads.securityRoundOp(
      roundId: id,
      checkpoint: 'Gate A',
      tenantId: 'tenant-1',
    ).toJson();

void main() {
  group('F-024 — per-entry salvage', () {
    test('one corrupt entry is skipped, the valid siblings survive', () async {
      final storage = FakeSecureStorage();
      final spy = _CaptureSpy();
      // 2 valid ops + 1 malformed entry (missing required keys).
      final blob = jsonEncode([
        _validOpJson('r1'),
        {'garbage': true}, // will throw in SyncOperation.fromJson
        _validOpJson('r2'),
      ]);
      await storage.write(key: SyncQueuePersistence.storageKey, value: blob);

      final persistence =
          SyncQueuePersistence(storage: storage, capture: spy.call);
      final queue = SyncQueueManager(persistence: persistence);
      await queue.init();

      // The two valid ops survived — NOT wiped.
      expect(queue.pendingCount, 2);
      // Quarantine captured the bad entry.
      final quarantine = await queue.readCorruptQuarantine();
      expect(quarantine, isNotNull);
      expect(quarantine, contains('garbage'));
      // Sentry capture fired exactly once with salvage counts.
      expect(spy.errors, hasLength(1));
      expect(spy.extras.single?['reason'], 'per_entry_salvage');
      expect(spy.extras.single?['salvaged'], 2);
      expect(spy.extras.single?['corrupt'], 1);
    });

    test('the salvaged list is re-persisted without the corrupt entry',
        () async {
      final storage = FakeSecureStorage();
      final blob = jsonEncode([
        _validOpJson('r1'),
        {'garbage': true},
      ]);
      await storage.write(key: SyncQueuePersistence.storageKey, value: blob);

      await SyncQueueManager(
        persistence: SyncQueuePersistence(storage: storage),
      ).init();

      // A second boot reads the cleaned blob → 1 op, no corruption.
      final spy2 = _CaptureSpy();
      final q2 = SyncQueueManager(
        persistence: SyncQueuePersistence(storage: storage, capture: spy2.call),
      );
      await q2.init();
      expect(q2.pendingCount, 1);
      expect(spy2.errors, isEmpty, reason: 'no further corruption to report');
    });
  });

  group('F-024 — whole-blob reset still quarantines + captures', () {
    test('top-level garbage JSON quarantines + captures, then resets',
        () async {
      final storage = FakeSecureStorage();
      final spy = _CaptureSpy();
      await storage.write(
          key: SyncQueuePersistence.storageKey, value: '{not valid json[',);

      final queue = SyncQueueManager(
        persistence: SyncQueuePersistence(storage: storage, capture: spy.call),
      );
      await queue.init();

      expect(queue.pendingCount, 0);
      expect(spy.errors, hasLength(1));
      expect(spy.extras.single?['reason'], 'top_level_unparseable');
      // Raw payload preserved for diagnostics.
      final quarantine = await queue.readCorruptQuarantine();
      expect(quarantine, contains('not valid json'));
      // The corrupt primary key is deleted (clean next boot).
      expect(
        await storage.read(key: SyncQueuePersistence.storageKey),
        isNull,
      );
    });

    test('valid JSON of the wrong shape (not a list) is captured + reset',
        () async {
      final storage = FakeSecureStorage();
      final spy = _CaptureSpy();
      await storage.write(
          key: SyncQueuePersistence.storageKey, value: '{"not":"a list"}',);

      final queue = SyncQueueManager(
        persistence: SyncQueuePersistence(storage: storage, capture: spy.call),
      );
      await queue.init();

      expect(queue.pendingCount, 0);
      expect(spy.extras.single?['reason'], 'not_a_list');
    });
  });
}
