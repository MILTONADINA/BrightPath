import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/typed_operation_codec.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:brightpath/offline/revoked_entitlement_replay.dart'
    show ReplayFacts;
import 'package:brightpath/offline/typed_outbox_author.dart';
import 'package:brightpath/offline/typed_outbox_drain.dart';
import 'package:brightpath/offline/typed_outbox_sender.dart';
import 'package:brightpath/offline/typed_outbox_store.dart';
import 'package:flutter_test/flutter_test.dart';

const _op = 'att.mark.record';
const _intent = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';
const _partition = OfflinePartition(
  principalId: 'p1',
  tenantId: 't1',
  schoolId: 's1',
  schemaProfileVersion: 'v1',
);
const _valid = ReplayFacts(
  entitlementValid: true,
  profileValid: true,
  providerGateOpen: true,
  withinCompatibilityWindow: true,
);

final _boundary = NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_PROFILE',
  operations: const [
    NativeAdmittedOperation(
      catalogueOperationId: _op,
      offline: true,
      effectfulProvider: false,
    ),
  ],
  envelopes: const [
    OfflineEnvelope(
      journeyId: 'attendance.mark',
      preloadAuthorityOperationId: 'att.roster.preload',
      partition: _partition,
      datasetVersion: 'd1',
      maxItems: 2,
      maxBytes: 4096,
      maxAgeSeconds: 3600,
      custodyKeyRef: 'platform-keystore',
      logoutRecovery: 'purge',
      deviceLossRpoStatement: 'Unsynced marks are lost with the device.',
      offlineOperations: [_op],
    ),
  ],
);

String? _attendanceValidator(Map<String, Object?> p) =>
    p['status'] is String ? null : 'status required';

OutboxOperationRecord _author({
  String op = _op,
  Map<String, Object?> payload = const {
    'student_id': 's-1',
    'status': 'present',
  },
  OfflinePartition partition = _partition,
  int open = 0,
  Map<String, TypedPayloadValidator>? validators,
}) => authorTypedRecord(
  boundary: _boundary,
  validators: validators ?? {_op: _attendanceValidator},
  intentId: _intent,
  catalogueOperationId: op,
  partition: partition,
  payload: payload,
  authoredAt: DateTime.utc(2026, 11, 10, 9),
  openRecordCount: open,
  baseVersion: 'v7',
  dependencyVersions: const {'roster:c1': 'r3'},
);

void main() {
  group('FR-003 typed operation record', () {
    test('FR-003 an authored record is pending, typed and key-bound', () {
      final r = _author();
      expect(r.state, OutboxState.pending);
      expect(r.catalogueOperationId, _op);
      expect(r.idempotencyKey, '$_op:$_intent');
      expect(r.keyIsBound, isTrue);
      expect(r.serverCommitted, isFalse);
      expect(r.baseVersion, 'v7');
      expect(r.dependencyVersions, {'roster:c1': 'r3'});
    });

    test(
      'FR-003 un-allowlisted, unvalidated or out-of-partition is refused',
      () {
        expect(
          () => _author(op: 'grades.table.write'),
          throwsA(isA<TypedEnqueueRefused>()),
        );
        expect(
          () => _author(validators: const {}),
          throwsA(isA<TypedEnqueueRefused>()),
        );
        expect(
          () => _author(payload: const {'student_id': 's-1'}),
          throwsA(isA<TypedEnqueueRefused>()),
        );
        expect(
          () => _author(
            partition: const OfflinePartition(
              principalId: 'p1',
              tenantId: 't2',
              schoolId: 's1',
              schemaProfileVersion: 'v1',
            ),
          ),
          throwsA(isA<TypedEnqueueRefused>()),
        );
        expect(() => _author(open: 2), throwsA(isA<TypedEnqueueRefused>()));
      },
    );

    test(
      'FR-003 a generic table name or credential in the payload is refused',
      () {
        for (final key in ['table', 'path', 'method', 'token', 'password']) {
          expect(
            () => _author(payload: {'status': 'present', key: 'x'}),
            throwsA(isA<TypedEnqueueRefused>()),
            reason: key,
          );
        }
      },
    );

    test('FR-003 lifecycle transitions are closed; done is terminal', () {
      final r = _author();
      final sending = r.transition(OutboxState.sending);
      expect(sending.transition(OutboxState.done).state, OutboxState.done);
      expect(() => r.transition(OutboxState.done), throwsStateError);
      expect(
        () => sending
            .transition(OutboxState.done)
            .transition(OutboxState.pending),
        throwsStateError,
      );
      expect(
        sending.transition(OutboxState.indeterminate).recovery,
        OutboxRecoveryAction.reconcile,
      );
      expect(
        r.transition(OutboxState.locked).recovery,
        OutboxRecoveryAction.export,
      );
    });

    test('FR-003 codec round-trips and rejects a generic table row', () {
      final r = _author();
      final row = encodeOutboxRow(r);
      final back = decodeOutboxRow(row);
      expect(back.intentId, r.intentId);
      expect(back.payload, r.payload);
      expect(back.dependencyVersions, r.dependencyVersions);
      expect(
        () => decodeOutboxRow({...row, 'table': 'grades'}),
        throwsFormatException,
      );
      expect(
        () => decodeOutboxRow({...row, 'idempotency_key': 'other'}),
        throwsFormatException,
      );
      expect(
        () => decodeOutboxRow({...row, 'state': 'syncing'}),
        throwsFormatException,
      );
      final body = encodeWireBody(r);
      expect(body['catalogue_operation_id'], _op);
      expect(body.containsKey('table'), isFalse);
      expect(body.containsKey('tenant_id'), isFalse);
    });

    test(
      'FR-003 result classes map to pending/conflict/indeterminate/locked',
      () {
        expect(
          classifyTypedResult(const TypedPostResult(status: 201)),
          OutboxState.done,
        );
        expect(
          classifyTypedResult(const TypedPostResult(status: 409)),
          OutboxState.conflict,
        );
        expect(
          classifyTypedResult(const TypedPostResult()),
          OutboxState.indeterminate,
        );
        expect(
          classifyTypedResult(const TypedPostResult(mayHaveBeenSent: false)),
          OutboxState.pending,
        );
        expect(
          classifyTypedResult(
            const TypedPostResult(
              status: 404,
              code: 'RELEASE.OPERATION.DISABLED',
            ),
          ),
          OutboxState.locked,
        );
      },
    );

    test('FR-003 drain posts typed records with the bound key and never a '
        'table route', () async {
      final store = MemoryTypedOutboxStore();
      await store.insert(_author());
      final sent = <String>[];
      final drain = TypedOutboxDrain(
        store: store,
        post: (key, body) async {
          sent.add('$key ${body['catalogue_operation_id']}');
          return const TypedPostResult(status: 201);
        },
        partition: () => _partition,
        facts: () => _valid,
      );
      expect(await drain.drain(), 1);
      expect(sent, ['$_op:$_intent $_op']);
      expect(store.all.single.state, OutboxState.done);
    });

    test('FR-003 a lost response leaves the record indeterminate, resent with '
        'the same key', () async {
      final store = MemoryTypedOutboxStore();
      await store.insert(_author());
      final keys = <String>[];
      var answer = const TypedPostResult();
      final drain = TypedOutboxDrain(
        store: store,
        post: (key, _) async {
          keys.add(key);
          return answer;
        },
        partition: () => _partition,
        facts: () => _valid,
      );
      await drain.drain();
      expect(store.all.single.state, OutboxState.indeterminate);
      answer = const TypedPostResult(status: 200);
      await drain.drain();
      expect(keys, ['$_op:$_intent', '$_op:$_intent']);
      expect(store.all.single.state, OutboxState.done);
    });

    test(
      'FR-003 without replay facts nothing is sent and nothing is dropped',
      () async {
        final store = MemoryTypedOutboxStore();
        await store.insert(_author());
        final drain = TypedOutboxDrain(
          store: store,
          post: (_, __) async => throw StateError('must not send'),
          partition: () => _partition,
          facts: () => null,
        );
        expect(await drain.drain(), 0);
        expect(store.all.single.state, OutboxState.pending);
      },
    );
  });
}
