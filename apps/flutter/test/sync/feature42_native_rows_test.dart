// Feature 42 FR-015 (BP-SESSION-REVOKE-001), native side: the offline replay
// boundary is one of the protected boundaries at which a revocation must be
// observed. Network, provider clock and entitlement facts are faked; the real
// Drift outbox table, the real drift-backed store, the real drain and the real
// replay decision run.
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/features/offline_outbox/outbox_store_setup.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart'
    show OfflinePartition;
import 'package:brightpath/offline/revoked_entitlement_replay.dart'
    show ReplayFacts;
import 'package:brightpath/offline/typed_outbox_drain.dart';
import 'package:brightpath/offline/typed_outbox_sender.dart'
    show TypedPostResult, classifyTypedResult;
import 'package:brightpath/offline/typed_outbox_store.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

const _req = 'BP-SESSION-REVOKE-001';
const _op = 'attendance.capture.commit';
const _intent = '4c1d7a52-90ce-4b1f-8f33-6d2a1e0b7c11';
const _otherIntent = '9f0b3c6d-2e41-4f5a-b7c8-1d2e3f405162';
const _partition = OfflinePartition(
  principalId: 'teacher-1',
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  schemaProfileVersion: 'schema-1',
);

/// A record the device authored while the session was still current.
OutboxOperationRecord _authored([String intentId = _intent]) =>
    OutboxOperationRecord(
      intentId: intentId,
      catalogueOperationId: _op,
      idempotencyKey: boundIdempotencyKey(_op, intentId),
      principalId: _partition.principalId,
      tenantId: _partition.tenantId,
      schoolId: _partition.schoolId,
      schemaProfileVersion: _partition.schemaProfileVersion,
      authoredAt: DateTime.utc(2026, 11, 20, 9),
      payload: const {'status': 'present'},
      state: OutboxState.pending,
    );

/// Entitlement and profile revoked after the intent was queued.
const _revoked = ReplayFacts(
  entitlementValid: false,
  profileValid: true,
  providerGateOpen: true,
  withinCompatibilityWindow: true,
);

/// The same facts read again later, after revocation (never restores access).
const _restored = ReplayFacts(
  entitlementValid: true,
  profileValid: true,
  providerGateOpen: true,
  withinCompatibilityWindow: true,
);

void main() {
  test(
    '$_req FR-015 NOT_PROVEN (revocation at event poll, push registration and protected boundary, idle/absolute/skew limits, outage, rotation and stolen-handle paths untested): revocation observed at the offline replay boundary locks '
    'the durable intent, sends nothing and survives a later valid entitlement',
    () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      await ensureOperationOutboxTable(db);
      final store = DriftTypedOutboxStore(db);
      await store.insert(_authored());

      final sent = <String>[];
      var attempts = 0;
      var facts = _revoked;
      final drain = TypedOutboxDrain(
        store: store,
        post: (key, body) async {
          attempts++;
          sent.add(key);
          return const TypedPostResult(status: 200);
        },
        partition: () => _partition,
        facts: () => facts,
      );

      // Next boundary after revocation: the drain observes it and denies the
      // newly unauthorized action before any request leaves the device.
      expect(await drain.drain(), 0);
      expect(attempts, 0);
      expect(sent, isEmpty);

      // The intent is not deleted: it is locked in the durable table with its
      // recovery identity (intent id, bound key, payload) intact.
      final locked = (await store.open(
        principalId: _partition.principalId,
        tenantId: _partition.tenantId,
        schoolId: _partition.schoolId,
      ))
          .single;
      expect(locked.state, OutboxState.locked);
      expect(locked.intentId, _intent);
      expect(locked.idempotencyKey, boundIdempotencyKey(_op, _intent));
      expect(locked.keyIsBound, isTrue);
      expect(locked.payload, const {'status': 'present'});
      expect(locked.serverCommitted, isFalse);
      expect(locked.recovery, OutboxRecoveryAction.export);

      // Revocation is terminal and wins over late finalization: a later
      // replay pass with valid facts still sends nothing.
      facts = _restored;
      expect(await drain.drain(), 0);
      expect(attempts, 0);

      // Control: the same drain does send an unimpaired intent, so the zero
      // above is the revocation's effect and not a disabled path.
      await store.insert(_authored(_otherIntent));
      expect(await drain.drain(), 1);
      expect(attempts, 1);
      expect(sent, [boundIdempotencyKey(_op, _otherIntent)]);
      final afterControl = await store.open(
        principalId: _partition.principalId,
        tenantId: _partition.tenantId,
        schoolId: _partition.schoolId,
      );
      final stillLocked =
          afterControl.singleWhere((r) => r.intentId == _intent);
      expect(stillLocked.state, OutboxState.locked);
      expect(canTransition(OutboxState.locked, OutboxState.sending), isFalse);

      // A revocation answered by the protected boundary itself (forbidden or
      // relationship narrowed) also locks instead of retrying.
      expect(
        classifyTypedResult(
          const TypedPostResult(status: 403, code: 'AUTH.FORBIDDEN'),
        ),
        OutboxState.locked,
      );
      expect(
        classifyTypedResult(
          const TypedPostResult(status: 403, code: 'OPERATION.NOT_PERMITTED'),
        ),
        OutboxState.locked,
      );
    },
  );
}
