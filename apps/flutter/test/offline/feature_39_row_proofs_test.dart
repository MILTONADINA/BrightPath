import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/profile_unavailable_outcome.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/core/view_state/outcome_from_code.dart';
import 'package:brightpath/offline/envelope_admission.dart';
import 'package:brightpath/offline/envelope_bootstrap.dart';
import 'package:brightpath/offline/legacy_replay_gate.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';
import 'package:brightpath/offline/revoked_entitlement_replay.dart' as replay;
import 'package:brightpath/offline/typed_outbox_author.dart';
import 'package:brightpath/offline/typed_outbox_drain.dart';
import 'package:brightpath/offline/typed_outbox_sender.dart';
import 'package:brightpath/offline/typed_outbox_store.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/sync_service_test_helpers.dart';

/// Feature 39 native row proofs. Every title carries the requirement id and
/// the row label; each runs the real Dart/widget code and fakes only the
/// network and platform boundaries.
const _blueprint = 'BP-BLUEPRINT-0017-001';
const _manifest = 'BP-RELEASE-MANIFEST-001';
const _operations = 'BP-RELEASE-OPERATIONS-001';
const _tcb = 'BP-RELEASE-TCB-001';
const _op = 'att.mark.record';
const _intent = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';
const _partition = OfflinePartition(
  principalId: 'p1',
  tenantId: 't1',
  schoolId: 's1',
  schemaProfileVersion: 'v1',
);
const _valid = replay.ReplayFacts(
  entitlementValid: true,
  profileValid: true,
  providerGateOpen: true,
  withinCompatibilityWindow: true,
);

OfflineEnvelope _env({
  String journey = 'attendance.mark',
  Set<EnvelopePart> omit = const {},
  String? rpo = 'Unsynced marks are lost with the device.',
}) => OfflineEnvelope(
  journeyId: journey,
  preloadAuthorityOperationId: omit.contains(EnvelopePart.preloadAuthority)
      ? null
      : 'att.roster.preload',
  partition: omit.contains(EnvelopePart.partition) ? null : _partition,
  datasetVersion: omit.contains(EnvelopePart.versions) ? null : 'd1',
  maxItems: omit.contains(EnvelopePart.limits) ? null : 2,
  maxBytes: omit.contains(EnvelopePart.limits) ? null : 4096,
  maxAgeSeconds: omit.contains(EnvelopePart.staleState) ? null : 3600,
  custodyKeyRef: omit.contains(EnvelopePart.custody)
      ? null
      : 'platform-keystore',
  logoutRecovery: omit.contains(EnvelopePart.logoutRecovery) ? null : 'purge',
  deviceLossRpoStatement: rpo,
  offlineOperations: const [_op],
);

NativeOfflineBoundary _boundary(
  List<OfflineEnvelope> envelopes, {
  bool listOp = true,
}) => NativeOfflineBoundary(
  profileId: 'TEST_NATIVE_PROFILE',
  operations: listOp
      ? const [
          NativeAdmittedOperation(
            catalogueOperationId: _op,
            offline: true,
            effectfulProvider: false,
          ),
        ]
      : const [],
  envelopes: envelopes,
);

String? _validator(Map<String, Object?> p) =>
    p['status'] is String ? null : 'status required';

OutboxOperationRecord _author(NativeOfflineBoundary b, {String op = _op}) =>
    authorTypedRecord(
      boundary: b,
      validators: {_op: _validator},
      intentId: _intent,
      catalogueOperationId: op,
      partition: _partition,
      payload: const {'student_id': 's-1', 'status': 'present'},
      authoredAt: DateTime.utc(2026, 11, 10, 9),
      openRecordCount: 0,
    );

Widget _gate(NativeOfflineBoundary b, String op) => ProviderScope(
  overrides: [
    nativeOfflineBoundaryProvider.overrideWithValue(b),
    isOnlineProvider.overrideWithValue(false),
  ],
  child: MaterialApp(
    home: NativeOperationGate(
      operationId: op,
      child: const Text('operation-screen'),
    ),
  ),
);

DioException _dio(int status, Object body) {
  final req = RequestOptions(path: '/x');
  return DioException(
    requestOptions: req,
    response: Response<Object?>(
      requestOptions: req,
      statusCode: status,
      data: body,
    ),
  );
}

void main() {
  tearDown(bootstrapOfflineEnvelopes); // restore the compiled profile

  group('feature 39 offline envelope rows', () {
    test(
      '$_blueprint FR-001: an envelope missing any part is rejected by name and never reaches the boundary',
      () {
        for (final part in EnvelopePart.values) {
          final verdict = validateEnvelope(_env(omit: {part}));
          expect(verdict.admitted, isFalse, reason: part.name);
          expect(verdict.missing, [part]);
        }
        expect(envelopeAdmitted(_env()), isTrue);
        final profile = _boundary([
          _env(),
          _env(journey: 'grades.entry', omit: {EnvelopePart.logoutRecovery}),
          _env(journey: 'messaging.send', rpo: null),
        ]);
        expect(envelopeRejections(profile.envelopes), {
          'grades.entry': ['logoutRecovery'],
          'messaging.send': ['deviceLossRpoStatement'],
        });
        final admitted = admitBoundaryEnvelopes(profile);
        expect(admitted.envelopes.map((e) => e.journeyId), ['attendance.mark']);
      },
    );

    testWidgets(
      '$_blueprint FR-002: only the named portion works after disconnect, local intent is pending and the device-loss RPO is stated',
      (tester) async {
        final b = _boundary([_env()]);
        final now = DateTime.utc(2026, 11, 10, 10);
        final fresh = DateTime.utc(2026, 11, 10, 9, 30);
        expect(
          b.availabilityOffline(
            _op,
            now: now,
            preloadedAt: fresh,
            revoked: false,
          ),
          OfflineAvailability.localPending,
        );
        expect(
          b.availabilityOffline(
            _op,
            now: now,
            preloadedAt: fresh,
            revoked: true,
          ),
          OfflineAvailability.locked,
        );
        expect(
          b.availabilityOffline(
            'grades.publish',
            now: now,
            preloadedAt: fresh,
            revoked: false,
          ),
          OfflineAvailability.explicitOffline,
        );
        expect(b.deviceLossRpoFor(_op), contains('lost with the device'));
        // Interface connectivity is only a hint; a bounded authenticated 2xx proves reachability.
        expect(
          isReachable(
            authenticatedStatus: null,
            elapsed: Duration.zero,
            timeout: const Duration(seconds: 5),
          ),
          isFalse,
        );
        expect(
          isReachable(
            authenticatedStatus: 204,
            elapsed: const Duration(milliseconds: 40),
            timeout: const Duration(seconds: 5),
          ),
          isTrue,
        );
        // The gate renders the named operation offline, and everything else as explicit offline.
        await tester.pumpWidget(_gate(b, _op));
        expect(find.text('operation-screen'), findsOneWidget);
        await tester.pumpWidget(_gate(_boundary(const []), _op));
        expect(find.text('operation-screen'), findsNothing);
        expect(
          find.byKey(const Key('native-operation-gate-needsConnection')),
          findsOneWidget,
        );
        expect(
          find.byKey(const Key('native-operation-gate-explicit-offline')),
          findsOneWidget,
        );
      },
    );

    test(
      '$_blueprint FR-003: only typed key-bound records are authored; generic tables, credentials and unlisted operations are refused',
      () {
        final b = _boundary([_env()]);
        final r = _author(b);
        expect(r.state, OutboxState.pending);
        expect(r.idempotencyKey, '$_op:$_intent');
        expect(r.keyIsBound, isTrue);
        expect(r.serverCommitted, isFalse);
        expect(
          () => _author(b, op: 'grades.table.write'),
          throwsA(isA<TypedEnqueueRefused>()),
        );
        for (final key in ['table', 'path', 'method', 'token', 'password']) {
          expect(
            () => authorTypedRecord(
              boundary: b,
              validators: {_op: _validator},
              intentId: _intent,
              catalogueOperationId: _op,
              partition: _partition,
              payload: {'status': 'present', key: 'x'},
              authoredAt: DateTime.utc(2026, 11, 10, 9),
              openRecordCount: 0,
            ),
            throwsA(isA<TypedEnqueueRefused>()),
            reason: key,
          );
        }
        expect(
          () => OfflineQueueGate(b).admit(makeOp(table: 'students')),
          throwsA(isA<OfflineQueueRefused>()),
        );
      },
    );
  });

  group('feature 39 release manifest rows', () {
    test(
      '$_manifest FR-004: the client trusts only the compiled profile; a test profile admits only its own complete envelope',
      () {
        expect(kCompiledProfileBoundary.profileId, 'FIRST_SCHOOL_PORTAL_V1');
        expect(kCompiledProfileBoundary.operations, isEmpty);
        expect(kCompiledProfileBoundary.envelopes, isEmpty);
        expect(admittedOfflineBoundary().offlineOperationIds(), isEmpty);
        bootstrapOfflineEnvelopes(_boundary([_env()]));
        expect(admittedOfflineBoundary().profileId, 'TEST_NATIVE_PROFILE');
        expect(admittedOfflineBoundary().offlineOperationIds(), [_op]);
        bootstrapOfflineEnvelopes();
        expect(admittedOfflineBoundary().offlineOperationIds(), isEmpty);
      },
    );

    test(
      '$_manifest FR-005: a lost response keeps one key, resolves to the committed state and is never reapplied',
      () async {
        final store = MemoryTypedOutboxStore();
        await store.insert(_author(_boundary([_env()])));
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
        expect(await drain.drain(), 1);
        expect(store.all.single.state, OutboxState.done);
        expect(await drain.drain(), 0); // committed: nothing is sent again
        expect(keys, ['$_op:$_intent', '$_op:$_intent']);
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

    test(
      '$_manifest FR-006: an envelope cannot self-admit an operation and one missing its partition binding is never admitted',
      () {
        final selfAdmitting = _boundary([_env()], listOp: false);
        expect(
          selfAdmitting.stateOf(_op, online: false),
          NativeOperationState.absent,
        );
        expect(selfAdmitting.mayQueue(_op), isFalse);
        final unbound = _boundary([
          _env(omit: {EnvelopePart.partition}),
        ]);
        expect(unbound.mayQueue(_op), isFalse);
        expect(
          unbound.stateOf(_op, online: false),
          NativeOperationState.needsConnection,
        );
        expect(() => _author(unbound), throwsA(isA<TypedEnqueueRefused>()));
      },
    );
  });

  group('feature 39 operation catalogue rows', () {
    test(
      '$_operations FR-007: every native record kind has one immutable catalogue id and one binding',
      () {
        final ids = nativeCatalogueOperationIds();
        expect(ids.toSet().length, nativeOperationCatalogue.length);
        final kinds = {
          for (final e in nativeOperationCatalogue)
            '${e.table}/${e.type.name}/${e.offlineAction}',
        };
        expect(kinds.length, nativeOperationCatalogue.length);
        for (final e in nativeOperationCatalogue) {
          expect(
            e.catalogueOperationId,
            matches(RegExp(r'^[a-z]+(\.[a-z_]+)+$')),
          );
          expect(catalogueEntryFor(e.catalogueOperationId), same(e));
          expect(
            catalogueOperationIdFor(
              table: e.table,
              type: e.type,
              offlineAction: e.offlineAction,
            ),
            e.catalogueOperationId,
          );
        }
      },
    );

    testWidgets(
      '$_operations FR-008: an unlisted or neighbouring operation is absent and refused, never inherited',
      (tester) async {
        expect(
          catalogueOperationIdFor(
            table: 'attendance_records',
            type: SyncOperationType.update,
          ),
          isNull,
        );
        expect(
          catalogueOperationIdFor(
            table: 'attendance_records',
            type: SyncOperationType.delete,
          ),
          isNull,
        );
        expect(
          catalogueOperationIdFor(
            table: 'students',
            type: SyncOperationType.create,
          ),
          isNull,
        );
        final gate = OfflineQueueGate(_boundary([_env()]));
        expect(
          () => gate.requireAdmitted('attendance.capture.export'),
          throwsA(isA<OfflineQueueRefused>()),
        );
        expect(
          () => gate.admit(
            makeOp(table: 'attendance_records', type: SyncOperationType.update),
          ),
          throwsA(isA<OfflineQueueRefused>()),
        );
        await tester.pumpWidget(
          _gate(_boundary([_env()]), 'attendance.capture.export'),
        );
        expect(
          find.byKey(const Key('native-operation-gate-absent')),
          findsOneWidget,
        );
        expect(find.text('operation-screen'), findsNothing);
      },
    );

    test(
      '$_operations FR-009: a revoked entitlement or profile after queueing locks the delayed record and only reconciliation resolves an initiated effect',
      () async {
        const revoked = replay.ReplayFacts(
          entitlementValid: false,
          profileValid: true,
          providerGateOpen: true,
          withinCompatibilityWindow: true,
        );
        final store = MemoryTypedOutboxStore();
        await store.insert(_author(_boundary([_env()])));
        var sent = 0;
        final drain = TypedOutboxDrain(
          store: store,
          post: (_, __) async {
            sent++;
            return const TypedPostResult(status: 201);
          },
          partition: () => _partition,
          facts: () => revoked,
        );
        expect(await drain.drain(), 0);
        expect(sent, 0);
        expect(store.all.single.state, isNot(OutboxState.done));
        const initiated = replay.TypedOperationRecord(
          intentId: _intent,
          catalogueOperationId: _op,
          idempotencyKey: '$_op:$_intent',
          state: replay.OutboxState.pending,
          effectInitiated: true,
        );
        const profileRevoked = replay.ReplayFacts(
          entitlementValid: true,
          profileValid: false,
          providerGateOpen: true,
          withinCompatibilityWindow: true,
        );
        expect(
          replay.decideReplay(initiated, profileRevoked),
          replay.ReplayDecision.lock,
        );
        expect(
          replay.decideReplay(
            const replay.TypedOperationRecord(
              intentId: _intent,
              catalogueOperationId: _op,
              idempotencyKey: '$_op:$_intent',
              state: replay.OutboxState.pending,
              isReconciliation: true,
              effectInitiated: true,
            ),
            profileRevoked,
          ),
          replay.ReplayDecision.reconcileOnly,
        );
      },
    );

    test(
      '$_operations FR-010: a legacy generic table write is locked on the device and never sent unless the profile enables it',
      () async {
        final api = RecordingApiClient();
        final queue = await makeQueue([makeOp(id: 'g1', table: 'grades')]);
        expect(await SyncService(api: api, queue: queue).processQueue(), 0);
        expect(api.calls.where((c) => c.contains('/sync/record/')), isEmpty);
        expect(queue.all.single.status, SyncStatus.failed);
        expect(queue.all.single.data, {'id': 'entity-g1', 'key': 'value'});
        final op = makeOp(id: 'g2', table: 'grades');
        expect(legacyOperationId(op), 'legacy.sync.record.create.grades');
        expect(isLockedLegacyOperation(op, const {}), isTrue);
        expect(
          isLockedLegacyOperation(op, const {
            'legacy.sync.record.create.grades',
          }),
          isFalse,
        );
        expect(
          isLockedLegacyOperation(
            makeOp(id: 'f', table: 'file_uploads'),
            const {},
          ),
          isFalse,
        );
      },
    );
  });

  group('feature 39 trusted computing base rows', () {
    test(
      '$_tcb FR-011: bootstrap admission depends on nothing but the compiled profile and drops corrupted or ambiguous envelopes',
      () {
        final corrupt = _boundary([
          _env(),
          _env(), // same journey id twice: ambiguous, deny by default
          _env(journey: 'grades.entry', omit: {EnvelopePart.custody}),
        ]);
        bootstrapOfflineEnvelopes(corrupt);
        expect(admittedOfflineBoundary().envelopes, isEmpty);
        expect(admittedOfflineBoundary().offlineOperationIds(), isEmpty);
        expect(lastEnvelopeRejections().keys, ['grades.entry']);
        bootstrapOfflineEnvelopes();
        expect(lastEnvelopeRejections(), isEmpty);
      },
    );

    test(
      '$_tcb FR-012: no response code is implicitly exempt; the disabled code is discriminated by code only',
      () {
        expect(
          isProfileUnavailableError(
            _dio(404, {
              'error': {'code': 'RELEASE.OPERATION.DISABLED'},
            }),
          ),
          isTrue,
        );
        expect(
          isProfileUnavailableError(
            _dio(404, {'code': 'RELEASE.OPERATION.DISABLED'}),
          ),
          isTrue,
        );
        expect(
          isProfileUnavailableError(_dio(404, {'code': 'RESOURCE.NOT_FOUND'})),
          isFalse,
        );
        expect(isProfileUnavailableError(_dio(503, {'message': 'x'})), isFalse);
        expect(
          outcomeFromCode('RELEASE.OPERATION.DISABLED'),
          UiOutcome.disabled,
        );
        expect(outcomeFromCode('SERVICE_UNAVAILABLE'), isNull);
        expect(outcomeFromCode(null), isNull);
      },
    );

    test(
      '$_tcb FR-013: an unavailable release authority fails closed, nothing is sent or dropped, and initiated reconciliation stays possible',
      () async {
        expect(
          outcomeFromCode('RELEASE.AUTHORITY.UNAVAILABLE'),
          UiOutcome.disabled,
        );
        final store = MemoryTypedOutboxStore();
        await store.insert(_author(_boundary([_env()])));
        final drain = TypedOutboxDrain(
          store: store,
          post: (_, __) async => throw StateError('must not send'),
          partition: () => _partition,
          facts: () => null, // authority facts unknown
        );
        expect(await drain.drain(), 0);
        expect(store.all.single.state, OutboxState.pending);
        const disabledProfile = replay.ReplayFacts(
          entitlementValid: true,
          profileValid: false,
          providerGateOpen: false,
          withinCompatibilityWindow: true,
        );
        expect(
          replay.decideReplay(
            const replay.TypedOperationRecord(
              intentId: _intent,
              catalogueOperationId: _op,
              idempotencyKey: '$_op:$_intent',
              state: replay.OutboxState.indeterminate,
              isReconciliation: true,
              effectInitiated: true,
            ),
            disabledProfile,
          ),
          replay.ReplayDecision.reconcileOnly,
        );
      },
    );
  });

  group('feature 39 applicability and release-control rows', () {
    test('BP-GLOBAL-AC-013 FR-014: while the profile is a draft with unresolved applicability, the native client admits no operation', () {
      expect(kCompiledProfileBoundary.profileId, 'FIRST_SCHOOL_PORTAL_V1');
      for (final id in nativeCatalogueOperationIds()) {
        expect(
          kCompiledProfileBoundary.stateOf(id, online: true),
          NativeOperationState.absent,
          reason: id,
        );
        expect(
          kCompiledProfileBoundary.stateOf(id, online: false),
          NativeOperationState.absent,
          reason: id,
        );
        expect(kCompiledProfileBoundary.mayQueue(id), isFalse, reason: id);
      }
      expect(kCompiledProfileBoundary.offlineOperationIds(), isEmpty);
    });

    test(
      '$_manifest $_tcb FR-015: release-control operations are operator-only, so the native client has no such catalogue entry and cannot author one',
      () {
        for (final e in nativeOperationCatalogue) {
          expect(e.catalogueOperationId, isNot(startsWith('release.')));
          expect(e.table, isNot(startsWith('release')));
        }
        final b = _boundary([_env()]);
        for (final id in [
          'release.control.admit_manifest',
          'release.control.activate_manifest',
          'release.control.rollback_manifest',
          'release.control.emergency_disable',
        ]) {
          expect(catalogueEntryFor(id), isNull);
          expect(b.mayQueue(id), isFalse);
          expect(() => _author(b, op: id), throwsA(isA<TypedEnqueueRefused>()));
          expect(
            () => OfflineQueueGate(b).requireAdmitted(id),
            throwsA(isA<OfflineQueueRefused>()),
          );
        }
      },
    );
  });
}
