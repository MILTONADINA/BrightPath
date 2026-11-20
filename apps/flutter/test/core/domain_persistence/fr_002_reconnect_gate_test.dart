// FR-002 (feature 14, BP-BLUEPRINT-0030-001), scenario
// BP-BLUEPRINT-0030-AC-001: cached authorization or settlement state changed
// offline is ignored as authority on reconnect; NestJS state wins; the
// legitimate intent is preserved and replayed only through the existing
// allowlisted sync path.

import 'package:brightpath/core/domain_persistence/cached_authority.dart';
import 'package:brightpath/core/domain_persistence/reconnect_authority_gate.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:flutter_test/flutter_test.dart';

import '../offline/sync_service_test_helpers.dart';

const _server = AuthoritySnapshot(
  roles: {'teacher'},
  capabilities: {'attendance.mark'},
  settlementState: 'PENDING',
);

AuthorityCache _tamperedCache() => AuthorityCache()
  ..writeLocal(
    const AuthoritySnapshot(
      roles: {'principal'},
      capabilities: {'finance.payment.approve'},
      settlementState: 'SETTLED',
    ),
  );

List<PendingIntent<SyncOperation>> _intentsFor(List<SyncOperation> ops) => [
  for (final op in ops)
    PendingIntent<SyncOperation>(
      intentId: op.id,
      operation: '${op.table}.${op.type.name}',
      payload: op,
    ),
];

void main() {
  test(
    'first (online-only) profile: gate is inert, replay unchanged',
    () async {
      var fetched = false;
      final cache = _tamperedCache();
      final gate = ReconnectAuthorityGate(
        cache: cache,
        fetchServerAuthority: () async {
          fetched = true;
          return _server;
        },
      );
      final decision = await gate.onConnectivityRestored(
        _intentsFor([makeOp()]),
      );
      expect(cachedAuthorityRevalidationEnabled, isFalse);
      expect(decision.replay, ReconnectReplay.unchanged);
      expect(decision.replayNow, isTrue);
      expect(gate.replayHeld, isFalse);
      expect(fetched, isFalse);
      // The tampered copy is still never authority.
      expect(cache.serverAuthority.isEmpty, isTrue);
    },
  );

  group('BP-BLUEPRINT-0030-AC-001 when the offline profile enables it', () {
    const enabled = CachedAuthorityReconciler(enabled: true);

    test(
      'tampered role and settlement lose to NestJS state; intent kept',
      () async {
        final cache = _tamperedCache();
        final gate = ReconnectAuthorityGate(
          cache: cache,
          fetchServerAuthority: () async => _server,
          reconciler: enabled,
        );
        final op = makeOp(id: 'intent-1', table: 'attendance_records');
        final intents = _intentsFor([op]);

        final decision = await gate.onConnectivityRestored(intents);

        expect(decision.replay, ReconnectReplay.afterRevalidation);
        expect(decision.reconciliation.discardedCachedAuthority, isTrue);
        expect(cache.stale, isTrue);
        expect(cache.serverAuthority.roles, {'teacher'});
        expect(cache.serverAuthority.capabilities, {'attendance.mark'});
        expect(cache.serverAuthority.settlementState, 'PENDING');
        expect(cache.local!.roles, isNot(contains('principal')));
        expect(cache.local!.settlementState, 'PENDING');
        expect(decision.intents, hasLength(1));
        expect(identical(decision.intents.single, intents.single), isTrue);
        expect(identical(decision.intents.single.payload, op), isTrue);
      },
    );

    test(
      'no generated snapshot operation: fail closed, nothing replayed',
      () async {
        final cache = _tamperedCache();
        final gate = ReconnectAuthorityGate(cache: cache, reconciler: enabled);
        final op = makeOp(id: 'intent-2');
        final queue = await makeQueue([op]);
        final api = RecordingApiClient();
        final service = SyncService(
          api: api,
          queue: queue,
          reconnectGate: gate,
        );

        final decision = await gate.onConnectivityRestored(_intentsFor([op]));

        expect(decision.replay, ReconnectReplay.held);
        expect(gate.replayHeld, isTrue);
        expect(cache.serverAuthority.isEmpty, isTrue);
        expect(cache.local!.isEmpty, isTrue);
        expect(await service.processQueue(force: true), 0);
        expect(api.calls, isEmpty);
        // The intent is preserved in the durable queue, unchanged.
        expect(queue.pending.map((o) => o.id), ['intent-2']);
        expect(queue.pending.single.status, SyncStatus.pending);
      },
    );

    test(
      'after revalidation the preserved intent replays via the allowlist',
      () async {
        final gate = ReconnectAuthorityGate(
          cache: _tamperedCache(),
          fetchServerAuthority: () async => _server,
          reconciler: enabled,
        );
        final op = makeOp(id: 'intent-3');
        final queue = await makeQueue([op]);
        final api = RecordingApiClient();
        final service = SyncService(
          api: api,
          queue: queue,
          reconnectGate: gate,
          enabledLegacyOperations: const {
            'legacy.sync.record.create.grades',
          },
        );

        final decision = await gate.onConnectivityRestored(_intentsFor([op]));

        expect(decision.replayNow, isTrue);
        expect(await service.processQueue(connectivityRestored: true), 1);
        expect(api.calls, ['POST /sync/record/grades']);
      },
    );

    test('a later successful reconnect lifts the hold', () async {
      var serverUp = false;
      final gate = ReconnectAuthorityGate(
        cache: _tamperedCache(),
        fetchServerAuthority: () async {
          if (!serverUp) throw Exception('offline');
          return _server;
        },
        reconciler: enabled,
      );
      await gate.onConnectivityRestored<SyncOperation>(const []);
      expect(gate.replayHeld, isTrue);
      serverUp = true;
      await gate.onConnectivityRestored<SyncOperation>(const []);
      expect(gate.replayHeld, isFalse);
    });
  });
}
