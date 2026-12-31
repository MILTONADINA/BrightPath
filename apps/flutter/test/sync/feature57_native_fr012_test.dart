// Native proof for feature 57 FR-012 (BP-OFFLINE-SEND-001): a batch returns a
// typed result per item; no provider credential enters a durable payload;
// connection loss after the request was sent, a malformed proxy response and
// process death after a possible effect each retain the same indeterminate
// operation, resolvable only by authenticated status.
//
// Real code: the production default sealer, the Drift store on a file, the
// author, the dispatcher, the production Dio transport and the session drain
// builder. Faked: the HTTP adapter, the clock and the platform keystore
// channel.

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/intent/intent_author.dart';
import 'package:brightpath/core/offline/intent/intent_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_sealer.dart';
import 'package:brightpath/core/offline/intent/intent_session_dispatcher.dart';
import 'package:brightpath/core/offline/intent/intent_store.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/intent/intent_test_support.dart';
import '../helpers/production_intent_sealer.dart';

enum _Fault { none, receiveTimeout, connectionError, htmlWithOk }

/// The one faked boundary: the server behind `DioIntentTransport`.
final class _Server implements HttpClientAdapter {
  _Fault fault = _Fault.none;
  final List<String> calls = [];

  Dio get dio => Dio(BaseOptions(baseUrl: 'https://api.brightpath.test'))
    ..httpClientAdapter = this;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    calls.add('${options.method} ${options.path}');
    switch (fault) {
      case _Fault.receiveTimeout:
      case _Fault.connectionError:
        throw DioException(
          requestOptions: options,
          type: fault == _Fault.receiveTimeout
              ? DioExceptionType.receiveTimeout
              : DioExceptionType.connectionError,
        );
      case _Fault.htmlWithOk:
        return ResponseBody.fromString(
          '<html>captive portal</html>',
          200,
          headers: const {
            Headers.contentTypeHeader: ['text/html'],
          },
        );
      case _Fault.none:
        final Object data = options.method == 'GET'
            ? {'intent_id': options.path.split('/')[3], 'status': 'COMMITTED'}
            : [
                for (final i in (options.data as Map)['items'] as List)
                  {'intent_id': (i as Map)['intent_id'], 'status': 'COMMITTED'},
              ];
        return ResponseBody.fromString(
          jsonEncode({'success': true, 'data': data}),
          200,
          headers: const {
            Headers.contentTypeHeader: ['application/json'],
          },
        );
    }
  }
}

/// One app process over [file]: its own database, store and dispatcher.
final class _Process {
  _Process(File file, IntentPayloadSealer sealer, this.server)
      : db = fileDb(file) {
    store = IntentStore(db, sealer, clock: () => now);
    dispatcher = IntentDispatcher(
      store: store,
      transport: DioIntentTransport(server.dio),
      gate: gateAll,
      partition: () => partitionA,
      clock: () => now,
    );
  }

  final _Server server;
  final AppDatabase db;
  late final IntentStore store;
  late final IntentDispatcher dispatcher;
  int now = 1000000;

  Future<OperationIntent> attendance({String recordId = recordA}) =>
      IntentAuthor(store: store, gate: gateAll).author(
        partition: partitionA,
        operationId: 'attendance_records.upsert',
        recordId: recordId,
        payload: attendancePayload(),
      );

  Future<List<OfflineIntent>> rows() => db.select(db.offlineIntents).get();
}

void main() {
  test(
    'BP-OFFLINE-SEND-001 FR-012: a batch returns one typed result per item, a '
    'credential never enters a durable payload, and a receive timeout, an HTML '
    'captive-portal 200 and a process death inside the batch each keep the same '
    'indeterminate operation until authenticated status resolves it',
    () async {
      const states = {
        'COMMITTED': IntentState.committed,
        'REJECTED': IntentState.rejected,
        'PENDING': IntentState.pending,
        'CONFLICTED': IntentState.conflicted,
        'INDETERMINATE': IntentState.indeterminate,
        'UNAUTHORIZED': IntentState.unauthorized,
        'UNSUPPORTED_VERSION': IntentState.unsupportedVersion,
      };
      final outcomes = parseBatchOutcomes(
        {
          'success': true,
          'data': [
            for (final name in states.keys)
              {
                'intent_id': name,
                'status': name,
                if (name == 'REJECTED') 'code': 'SYNC.X',
              },
          ],
        },
        states.keys.toList(),
      );
      expect(outcomes.map((o) => o.intentId), states.keys);
      expect(outcomes.map((o) => o.state), states.values);
      expect(outcomes[1].code, 'SYNC.X');
      expect(
        parseBatchOutcomes('<html>captive portal</html>', ['a']).single.state,
        IntentState.indeterminate,
      );

      final sealer = await productionIntentSealer();
      File fresh() {
        final file = tempDbFile();
        addTearDown(() => file.parent.deleteSync(recursive: true));
        return file;
      }

      // No provider credential may enter a durable payload.
      final refusing = _Process(fresh(), sealer, _Server());
      addTearDown(refusing.db.close);
      await expectLater(
        IntentAuthor(store: refusing.store, gate: gateAll).author(
          partition: partitionA,
          operationId: 'security_rounds.upsert',
          recordId: recordA,
          payload: {
            'checkpoint': 'Gate 1',
            'notes': ['sk', 'live', 'abcdefghijkl'].join('_'),
          },
        ),
        throwsA(
          isA<IntentRefusal>().having(
            (r) => r.reason,
            'reason',
            IntentRefusalReason.credentialField,
          ),
        ),
      );
      expect(await refusing.rows(), isEmpty);

      // Lost response and HTML 200: the same intent, indeterminate, then only
      // the authenticated status read; no second batch.
      for (final fault in [_Fault.receiveTimeout, _Fault.htmlWithOk]) {
        final server = _Server()..fault = fault;
        final app = _Process(fresh(), sealer, server);
        addTearDown(app.db.close);
        final intent = await app.attendance();
        await app.dispatcher.drain();
        var row = (await app.rows()).single;
        expect(row.state, IntentState.indeterminate.name, reason: fault.name);
        expect(row.intentId, intent.intentId);
        expect(row.idempotencyKey, intent.idempotencyKey);
        expect(row.semanticDigest, intent.semanticDigest);
        if (fault == _Fault.htmlWithOk) {
          expect(row.lastCode, intentResultMalformedCode);
        }

        server.fault = _Fault.none;
        app.now += 3600000;
        await app.dispatcher.drain();
        row = (await app.rows()).single;
        expect(row.state, IntentState.committed.name, reason: fault.name);
        expect(row.intentId, intent.intentId);
        expect(server.calls, [
          'POST /sync/intents/batch',
          'GET /sync/intents/${intent.intentId}/status',
        ]);
      }

      // A connection that never opened leaves the intent queued at no cost.
      final offline = _Process(
        fresh(),
        sealer,
        _Server()..fault = _Fault.connectionError,
      );
      addTearDown(offline.db.close);
      await offline.attendance();
      await offline.dispatcher.drain();
      final unsent = (await offline.rows()).single;
      expect(unsent.state, IntentState.queued.name);
      expect(unsent.attempts, 0);

      // Process death inside the batch: a new process opens the claimed rows,
      // keeps them indeterminate and asks status, never resending.
      final file = fresh();
      final before = _Process(file, sealer, _Server());
      final first = await before.attendance();
      final second = await before.attendance(recordId: recordB);
      final ids = [first.intentId, second.intentId];
      await before.store.claimForSend(partitionA, ids);
      await before.db.close();

      // While status is unreadable they stay the same indeterminate intents.
      final server = _Server()..fault = _Fault.connectionError;
      final after = _Process(file, resolveProductionSealer(), server);
      addTearDown(after.db.close);
      await after.dispatcher.drain();
      final interrupted = (await after.store.load(partitionA)).intents;
      expect(interrupted.map((i) => i.intentId), ids);
      for (final intent in interrupted) {
        expect(intent.state, IntentState.indeterminate);
        expect(intent.lastCode, intentInterruptedCode);
      }

      server.fault = _Fault.none;
      after.now += 3600000;
      await after.dispatcher.drain();
      final settled = (await after.store.load(partitionA)).intents;
      expect(settled.map((i) => i.intentId), ids);
      expect(settled.map((i) => i.state), everyElement(IntentState.committed));
      expect(settled.first.idempotencyKey, first.idempotencyKey);
      expect(settled.last.idempotencyKey, second.idempotencyKey);
      expect(server.calls, everyElement(startsWith('GET /sync/intents/')));

      // The session drain builder's default sealer (the worker passes its own
      // default into the same builder):
      // it opens what the foreground sealed and sends it.
      final drainFile = fresh();
      final foreground = _Process(drainFile, sealer, _Server());
      addTearDown(foreground.db.close);
      final waiting = await foreground.attendance();
      final backgroundServer = _Server();
      await sessionIntentDispatcher(
        database: foreground.db,
        dio: backgroundServer.dio,
        partition: () => partitionA,
        generation: () async => null,
        gate: gateAll,
      ).drain();
      expect(backgroundServer.calls, ['POST /sync/intents/batch']);
      expect((await foreground.rows()).single.intentId, waiting.intentId);
      expect(
        (await foreground.rows()).single.state,
        IntentState.committed.name,
      );
    },
  );
}
