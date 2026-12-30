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
import '../../helpers/isolated_sync_queue.dart';

/// Records Sentry captures so we can assert telemetry fired.
class _CaptureSpy {
  final List<Object> errors = [];
  final List<Map<String, dynamic>?> extras = [];

  Future<void> call(
    Object error, {
    StackTrace? stackTrace,
    Map<String, dynamic>? extras,
  }) async {
    errors.add(error);
    this.extras.add(extras);
  }
}

/// A valid serialized op (round-trips through SyncOperation.fromJson).
Map<String, dynamic> _validOpJson(String id) =>
    SyncFieldPayloads.securityRoundOp(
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
      final queue = isolatedSyncQueue(persistence: persistence);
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

      await isolatedSyncQueue(
        persistence: SyncQueuePersistence(storage: storage),
      ).init();

      // A second boot reads the cleaned blob → 1 op, no corruption.
      final spy2 = _CaptureSpy();
      final q2 = isolatedSyncQueue(
        persistence: SyncQueuePersistence(storage: storage, capture: spy2.call),
      );
      await q2.init();
      expect(q2.pendingCount, 1);
      expect(spy2.errors, isEmpty, reason: 'no further corruption to report');
    });

    test('salvaged current merges complete backup and current id wins',
        () async {
      final storage = FakeSecureStorage();
      final backupOnly = _validOpJson('backup-only');
      final backupShared = _validOpJson('shared-round');
      final currentShared = _validOpJson('shared-round')
        ..['id'] = backupShared['id'];
      (currentShared['data'] as Map<String, dynamic>)['checkpoint'] =
          'Current Gate';
      final currentOnly = _validOpJson('current-only');
      await storage.write(
        key: SyncQueuePersistence.backupKey,
        value: jsonEncode([backupOnly, backupShared]),
      );
      await storage.write(
        key: SyncQueuePersistence.storageKey,
        value: jsonEncode([
          currentShared,
          {'garbage': true},
          currentOnly,
        ]),
      );

      final queue = isolatedSyncQueue(storage: storage);
      await queue.init();

      expect(
        queue.pending.map((operation) => operation.entityId),
        containsAll(['backup-only', 'shared-round', 'current-only']),
      );
      expect(queue.pending, hasLength(3));
      expect(
        queue.pending
            .singleWhere((op) => op.id == backupShared['id'])
            .data['checkpoint'],
        'Current Gate',
      );
    });
  });

  group('F-024 — whole-blob reset still quarantines + captures', () {
    test('missing first primary recovers its complete backup', () async {
      final storage = FakeSecureStorage();
      final backup = jsonEncode([_validOpJson('first-persist-round')]);
      // persist() writes this generation first; absence of the primary models
      // process death before its following secure-storage write completes.
      await storage.write(
        key: SyncQueuePersistence.backupKey,
        value: backup,
      );

      final recovered = isolatedSyncQueue(storage: storage);
      await recovered.init();

      expect(recovered.pending, hasLength(1));
      expect(recovered.pending.single.entityId, 'first-persist-round');
      expect(
        await storage.read(key: SyncQueuePersistence.storageKey),
        backup,
      );
    });

    test('a torn current blob recovers the last complete generation', () async {
      final storage = FakeSecureStorage();
      final writer = isolatedSyncQueue(storage: storage);
      await writer.init();
      await writer.enqueue(
        SyncFieldPayloads.securityRoundOp(
          roundId: 'first-durable-round',
          checkpoint: 'Gate A',
          tenantId: 'tenant-1',
        ),
      );
      await writer.enqueue(
        SyncFieldPayloads.securityRoundOp(
          roundId: 'newer-round',
          checkpoint: 'Gate B',
          tenantId: 'tenant-1',
        ),
      );
      await storage.write(
        key: SyncQueuePersistence.storageKey,
        value: '{truncated',
      );

      final recovered = isolatedSyncQueue(storage: storage);
      await recovered.init();

      expect(recovered.pending, hasLength(1));
      expect(recovered.pending.single.entityId, 'first-durable-round');
      expect(
        await storage.read(key: SyncQueuePersistence.storageKey),
        await storage.read(key: SyncQueuePersistence.backupKey),
      );
    });

    test('top-level garbage JSON quarantines + captures, then resets',
        () async {
      final storage = FakeSecureStorage();
      final spy = _CaptureSpy();
      await storage.write(
        key: SyncQueuePersistence.storageKey,
        value: '{not valid json[',
      );

      final queue = isolatedSyncQueue(
        persistence: SyncQueuePersistence(storage: storage, capture: spy.call),
      );
      await queue.init();

      expect(queue.pendingCount, 0);
      expect(spy.errors, hasLength(1));
      expect(spy.extras.single?['reason'], 'top_level_unparseable');
      // Only the exception TYPE leaves the device (INV-SEC-045): the key is
      // `error_type`, the value a bare type name, never the exception text.
      expect(spy.extras.single, {
        'reason': 'top_level_unparseable',
        'error_type': 'FormatException',
      });
      // Raw payload preserved for diagnostics.
      final quarantine = await queue.readCorruptQuarantine();
      expect(quarantine, contains('not valid json'));
      final reason =
          (jsonDecode(quarantine!) as Map<String, dynamic>)['reason'];
      expect(reason, 'top-level JSON unparseable: FormatException');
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
        key: SyncQueuePersistence.storageKey,
        value: '{"not":"a list"}',
      );

      final queue = isolatedSyncQueue(
        persistence: SyncQueuePersistence(storage: storage, capture: spy.call),
      );
      await queue.init();

      expect(queue.pendingCount, 0);
      expect(spy.extras.single?['reason'], 'not_a_list');
    });
  });
}
