// Native proofs for feature 57 FR-010 and FR-011. FR-012 is proved with the
// production sealer in feature57_native_fr012_test.dart.
//
// FR-010 (BP-OFFLINE-STORAGE-ARCHITECTURE-001): offline storage is a
// structured, partitioned database (native Drift/SQLite); committed local
// intent survives a restart; nothing is read or sent across a partition; no
// generic authenticated response is ever served from a cache.
//
// FR-011 (BP-OFFLINE-SEND-001): dispatch is keyed by the stable intent_id
// under its bound idempotency key, in dependency order, with a
// catalogue-type-specific retry policy; a crash before/after send, distinct
// retry request ids, a lost response and a dependency failure never create a
// semantically new intent or discard one as success.
//
// FR-012 (BP-OFFLINE-SEND-001): a batch returns a typed result per item; no
// provider credential enters a durable payload; connection loss after the
// request was sent, a malformed proxy response and process death after a
// possible effect each retain the same indeterminate operation, resolvable
// only by authenticated status.
//
// Real code under test: core/offline/intent/* (store, dispatcher, transport,
// wire results) and core/database (the Drift schema). Faked: the HTTP boundary
// (the production `DioIntentTransport` over a scripted `HttpClientAdapter`,
// and the `IntentTransport` seam), the clock, and the at-rest intent sealer
// (`FakeSealer`): production has only `RefusingIntentSealer` until the native
// custody ADR is approved, so every test here whose intent is sealed
// successfully is titled NOT_PROVEN (feature57_native_custody_prerequisite_test).

import 'dart:typed_data';

import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/intent/intent_author.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_retry_policy.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:brightpath/core/realtime/event_feed_gateway.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/offline/intent/intent_test_support.dart';

const _reqStorage = 'BP-OFFLINE-STORAGE-ARCHITECTURE-001';
const _reqSend = 'BP-OFFLINE-SEND-001';

/// Where the one HTTP boundary is faked: the transport, not the client.
enum _Fault {
  /// The request left the device and the response was lost (`receiveTimeout`
  /// belongs to the Dio class that "may have been applied").
  receiveTimeout,

  /// No socket was ever opened: provably no effect.
  connectionError,

  /// A captive portal answers 200 with HTML.
  htmlWithOk,
}

/// Scripted backend for the production `DioIntentTransport`.
final class _ScriptedBackend implements HttpClientAdapter {
  _ScriptedBackend(this.fault);

  _Fault fault;
  final List<String> paths = [];
  final List<String> methods = [];

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    paths.add(options.path);
    methods.add(options.method);
    switch (fault) {
      case _Fault.receiveTimeout:
        throw DioException(
          requestOptions: options,
          type: DioExceptionType.receiveTimeout,
          error: 'response lost after the request was sent',
        );
      case _Fault.connectionError:
        throw DioException(
          requestOptions: options,
          type: DioExceptionType.connectionError,
          error: 'no route to host',
        );
      case _Fault.htmlWithOk:
        return ResponseBody.fromString(
          '<html>captive portal</html>',
          200,
          headers: const {
            Headers.contentTypeHeader: ['text/html; charset=utf-8'],
          },
        );
    }
  }
}

/// The production transport over the scripted boundary, with the real store
/// and dispatcher so a state is only ever what the Drift row says.
final class _WireHarness {
  _WireHarness(this.backend, {AppDatabase? db}) : db = db ?? memoryDb() {
    store = IntentStore(this.db, FakeSealer(), clock: () => now);
    dispatcher = IntentDispatcher(
      store: store,
      transport: DioIntentTransport(
        Dio(BaseOptions(baseUrl: 'https://api.brightpath.test'))
          ..httpClientAdapter = backend,
        clock: () => DateTime.fromMillisecondsSinceEpoch(now),
      ),
      gate: gateAll,
      partition: () => active,
      clock: () => now,
    );
  }

  final _ScriptedBackend backend;
  final AppDatabase db;
  late final IntentStore store;
  late final IntentDispatcher dispatcher;
  int now = 1000000;
  IntentPartition active = partitionA;

  Future<OperationIntent> attendance({String recordId = recordA}) =>
      IntentAuthor(store: store, gate: gateAll).author(
        partition: partitionA,
        operationId: 'attendance_records.upsert',
        recordId: recordId,
        payload: attendancePayload(),
      );

  Future<List<OfflineIntent>> rows() => db.select(db.offlineIntents).get();
}

Future<IntentState> stateOf(Harness h, String id) async =>
    (await h.store.states(partitionA, [id]))[id]!;

void main() {
  test(
    '$_reqStorage FR-010 NOT_PROVEN (production at-rest intent sealer pending the native custody ADR, the harness fakes it; the whole-app shell-cache and no-response-cache proof is feature57_fr010_shell_cache_test.dart): offline storage is one structured, partitioned '
    'Drift database whose committed intent survives a restart',
    () async {
      final h = Harness(active: partitionB);
      // The offline stores are real SQLite tables in the one app database,
      // not preferences or a key-value blob.
      expect(h.db.schemaVersion, 10);
      expect(
        h.db.allTables.map((t) => t.actualTableName),
        containsAll([
          'offline_intents',
          'sync_pull_checkpoints',
          'offline_dataset_descriptors',
        ]),
      );
      expect(
        h.db.offlineIntents.primaryKey.map((c) => c.name).toSet(),
        {'intent_id'},
      );
      // Every intent row carries the full (principal, tenant, school)
      // partition and no table/method/path envelope column.
      final intentColumns = h.db.offlineIntents.columnsByName.keys.toSet();
      expect(
        intentColumns,
        containsAll([
          'principal_id',
          'tenant_id',
          'school_id',
          'operation_id',
          'idempotency_key',
          'semantic_digest',
          'sequence',
        ]),
      );
      expect(intentColumns.contains('table'), isFalse);
      expect(intentColumns.contains('method'), isFalse);
      expect(intentColumns.contains('path'), isFalse);
      expect(intentColumns.contains('url'), isFalse);

      // One partition never sees or sends another partition's work.
      await h.attendance(partition: partitionA);
      await h.attendance(partition: partitionOtherSchool);
      expect((await h.store.load(partitionA)).intents, hasLength(1));
      expect((await h.store.load(partitionB)).intents, isEmpty);
      expect((await h.store.load(partitionOtherSchool)).intents, hasLength(1));
      await h.dispatcher.drain();
      expect(
        h.transport.sentBatches,
        isEmpty,
        reason: 'the active partition owns none of this work',
      );
      h.active = partitionA;
      await h.dispatcher.drain();
      expect(h.transport.sentPartitions, [partitionA]);
      expect(h.transport.sentBatches.single, hasLength(1));
      expect(
        h.transport.sentBatches.single.single['intent_id'],
        (await h.store.load(partitionA)).intents.single.intentId,
      );

      // A committed local intent survives a restart of the same database
      // file, in its own partition only.
      final file = tempDbFile();
      final before = Harness(db: fileDb(file));
      final intent = await before.attendance();
      await before.db.close();
      final after = Harness(db: fileDb(file));
      final restored = (await after.store.load(partitionA)).intents.single;
      expect(restored.intentId, intent.intentId);
      expect(restored.state, IntentState.queued);
      expect(restored.semanticDigest, intent.semanticDigest);
      expect((await after.store.load(partitionB)).intents, isEmpty);
      expect((await after.store.load(partitionOtherSchool)).intents, isEmpty);
      await after.db.close();

      // The public shell cache (the only preference-backed store) holds one
      // opaque, non-sensitive cursor and never an authenticated response,
      // a business record or a credential.
      SharedPreferences.setMockInitialValues({});
      final cursorStore = SharedPreferencesEventCursorStore(
        tenantId: 'tenant-1',
        userId: 'teacher-a',
      );
      await cursorStore.write('cursor-opaque-value');
      final prefs = await SharedPreferences.getInstance();
      final cached = prefs.getKeys().map((key) => key).toList();
      expect(cached, hasLength(1));
      expect(
        prefs.getString(cached.single),
        'cursor-opaque-value',
      );
      final cachedText = prefs.getString(cached.single)!;
      expect(cachedText, isNot(contains('Bearer')));
      expect(cachedText, isNot(contains(studentA)));
      expect(cachedText, isNot(contains(classA)));
      expect(cachedText, isNot(contains(recordA)));
      // A malformed cursor is refused, never stored.
      await expectLater(
        cursorStore.write('not a valid cursor!'),
        throwsA(isA<FormatException>()),
      );
    },
  );

  test(
    '$_reqSend FR-011 NOT_PROVEN (production at-rest intent sealer pending the native custody ADR, the harness fakes it; crash before send, authorization change, partial effect graph and dependency-hold paths are in feature57_fr011_dispatch_paths_test.dart): dispatch is keyed by the stable intent_id under its '
    'bound idempotency key in dependency order and never creates a second '
    'intent',
    () async {
      // A dependency failure holds the dependent intent: it stays retained
      // with a typed reason instead of being sent out of order or discarded.
      late String parentId;
      final transport = FakeTransport();
      final h = Harness(transport: transport);
      final parent = await h.attendance(recordId: recordB);
      parentId = parent.intentId;
      final child = await h.attendance(dependencies: [parent.intentId]);
      transport.onBatch = (intents) => IntentBatchDelivered([
            for (final i in intents)
              IntentItemOutcome(
                i.intentId,
                i.intentId == parentId
                    ? IntentState.rejected
                    : IntentState.pending,
              ),
          ]);
      await h.dispatcher.drain();
      h.now += 3600000;
      await h.dispatcher.drain();
      expect(transport.sentBatches, hasLength(1));
      expect(await stateOf(h, parent.intentId), IntentState.rejected);
      final heldChild = (await h.store.load(partitionA))
          .intents
          .singleWhere((i) => i.intentId == child.intentId);
      expect(heldChild.state, IntentState.pending);
      expect(heldChild.lastCode, intentDependencyBlockedCode);
      expect(await h.rowCount(), 2);

      // Every resend carries the SAME intent id, idempotency key and semantic
      // digest: a retry is never a semantically new intent.
      final retryTransport = FakeTransport(
        onBatch: (intents) =>
            FakeTransport.replyAll(intents, IntentState.pending),
      );
      final rh = Harness(transport: retryTransport);
      final intent = await rh.attendance();
      for (var i = 0; i < 3; i++) {
        await rh.dispatcher.drain();
        rh.now += 3600000;
      }
      expect(retryTransport.sentBatches, hasLength(3));
      for (final batch in retryTransport.sentBatches) {
        expect(batch.single['intent_id'], intent.intentId);
        expect(batch.single['idempotency_key'], intent.idempotencyKey);
        expect(batch.single['semantic_digest'], intent.semanticDigest);
        expect(batch.single.containsKey('request_id'), isFalse);
      }
      expect(await rh.rowCount(), 1);

      // The retry budget is catalogue-type specific: a removal class exhausts
      // earlier than a whole-roster class.
      final removal = IntentRetryPolicy.scheduleFor(IntentRetryClass.removal);
      final roster =
          IntentRetryPolicy.scheduleFor(IntentRetryClass.attendanceRoster);
      expect(removal.automaticBudget, lessThan(roster.automaticBudget));
      expect(
        IntentOperationId.studentDelete.retryClass,
        IntentRetryClass.removal,
      );
      expect(
        IntentOperationId.attendanceUpsert.retryClass,
        IntentRetryClass.attendanceRoster,
      );

      // A crash after the send was claimed is recovered as INDETERMINATE: the
      // same intent, never a fresh duplicate, and it is resolved by
      // authenticated status rather than a blind resend.
      final crashTransport = FakeTransport();
      final ch = Harness(transport: crashTransport);
      final crashing = await ch.attendance();
      await ch.store.claimForSend(partitionA, [crashing.intentId]);
      await ch.dispatcher.drain();
      expect(crashTransport.sentBatches, isEmpty);
      expect(crashTransport.statusAsked, [crashing.intentId]);
      expect(await stateOf(ch, crashing.intentId), IntentState.indeterminate);
      expect(await ch.rowCount(), 1);
      expect(
        (await ch.store.load(partitionA)).intents.single.idempotencyKey,
        crashing.idempotencyKey,
      );
    },
  );
}
