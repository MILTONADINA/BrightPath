// Native proofs for feature 57 FR-008 and FR-009 (BP-OFFLINE-INTENT-001).
//
// FR-008: only generated, allowlisted operation records may be queued; an
// arbitrary table name, action envelope, credential or unsupported payload
// is refused before any "saved" UI; a generated command keeps the same
// intent, idempotency key, semantic digest, sequence and dependencies across
// restart; the generic `SyncOperation(table, entityId, data)` envelope is
// replaced by per-operation endpoints and generated records.
//
// FR-009: a local save never displays provider delivery, authenticated read
// or server commitment; after a custody change and restart the app shows the
// retained allowed intent or an explicit lock/purge recovery; a local message
// replay yields one accepted append or a visible rejection.
//
// Real code under test: core/offline/intent/* (author, catalogue, admission,
// store, dispatcher), features/security/screens/round_save_service.dart and
// features/messaging/data/message_replay_dispatch.dart. Only the HTTP
// boundary (an ApiClient subclass) and the clock are faked.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/intent/intent_admission.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_refusal.dart';
import 'package:brightpath/core/offline/intent/intent_save_outcome.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/messaging/data/message_replay_dispatch.dart';
import 'package:brightpath/features/messaging/data/message_offline_queue.dart';
import 'package:brightpath/features/messaging/repositories/messages_repository.dart';
import 'package:brightpath/features/security/screens/round_save_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/intent/intent_test_support.dart';
import '../helpers/fake_secure_storage.dart';

const _req = 'BP-OFFLINE-INTENT-001';

const _roundId = '88888888-8888-4888-8888-888888888888';
const _conversationId = '99999999-9999-4999-8999-999999999999';
const _clientMessageId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

/// Records the POST bodies the messaging repository sends and answers with a
/// message row the real `Message.fromJson` can parse. The HTTP boundary is
/// the only thing faked here.
class _RecordingApiClient extends ApiClient {
  _RecordingApiClient() : super(storage: FakeSecureStorage());

  final List<Map<String, dynamic>> posts = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(Map<String, dynamic>.from(data as Map));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
      data: {
        'id': 'server-message-1',
        'conversationId': _conversationId,
        'sender': <String, dynamic>{'id': 'teacher-a'},
        'content': 'queued offline',
        'clientMessageId': _clientMessageId,
        'createdAt': '2026-11-12T08:00:00.000Z',
      } as T?,
    );
  }
}

void main() {
  test(
    '$_req FR-008 NOT_PROVEN (refusal before any saved UI and retirement of the generic SyncOperation envelope unproven): only a generated, allowlisted operation record is queued '
    'and it keeps its identity across restart',
    () async {
      final h = Harness();

      // An arbitrary table name and an unknown operation are refused before
      // anything is stored.
      expect(
        () => admitOperation('attendance_records'),
        throwsA(
          isA<IntentRefusal>().having(
            (r) => r.reason,
            'reason',
            IntentRefusalReason.arbitraryTable,
          ),
        ),
      );
      expect(
        () => admitOperation('users.upsert'),
        throwsA(
          isA<IntentRefusal>().having(
            (r) => r.reason,
            'reason',
            IntentRefusalReason.unknownOperation,
          ),
        ),
      );
      await expectLater(
        h.author.author(
          partition: partitionA,
          operationId: 'attendance_records',
          recordId: recordA,
          payload: attendancePayload(),
        ),
        throwsA(isA<IntentRefusal>()),
      );

      // An action envelope, a credential and an unsupported member are
      // refused too, and nothing reaches the store.
      for (final refused in <(Map<String, Object?>, IntentRefusalReason)>[
        (
          {...attendancePayload(), 'table': 'attendance_records'},
          IntentRefusalReason.actionEnvelope,
        ),
        (
          {...attendancePayload(), 'action': 'upsert'},
          IntentRefusalReason.actionEnvelope,
        ),
        (
          {...attendancePayload(), 'access_token': 'abc'},
          IntentRefusalReason.credentialField,
        ),
        (
          {...attendancePayload(), 'marks_obtained': 4},
          IntentRefusalReason.unsupportedPayload,
        ),
      ]) {
        await expectLater(
          h.author.author(
            partition: partitionA,
            operationId: 'attendance_records.upsert',
            recordId: recordA,
            payload: refused.$1,
          ),
          throwsA(
            isA<IntentRefusal>().having(
              (r) => r.reason,
              'reason',
              refused.$2,
            ),
          ),
        );
      }
      expect(await h.rowCount(), 0);

      // The generated record is durable, partitioned and typed: the generic
      // table envelope store stays empty and the wire body names the
      // catalogue operation, never a table.
      final file = tempDbFile();
      final before = Harness(db: fileDb(file));
      final first = await before.attendance(recordId: recordA);
      final second = await before.attendance(
        recordId: recordB,
        dependencies: [first.intentId],
      );
      await before.db.close();

      final after = Harness(db: fileDb(file));
      final restored = (await after.store.load(partitionA)).intents;
      expect(restored, hasLength(2));
      final restoredSecond = restored.singleWhere(
        (i) => i.intentId == second.intentId,
      );
      expect(restoredSecond.intentId, second.intentId);
      expect(restoredSecond.idempotencyKey, second.idempotencyKey);
      expect(restoredSecond.semanticDigest, second.semanticDigest);
      expect(restoredSecond.sequence, second.sequence);
      expect(restoredSecond.dependencies, [first.intentId]);
      expect(restoredSecond.operation, IntentOperationId.attendanceUpsert);
      expect(
        await after.db.select(after.db.syncOperations).get(),
        isEmpty,
        reason: 'the generic table envelope store must stay unused',
      );

      await after.dispatcher.drain();
      final wire = after.transport.sentBatches.single;
      expect(
        wire.map((w) => w['intent_id']),
        [first.intentId, second.intentId],
      );
      for (final item in wire) {
        expect(item['operation_id'], 'attendance_records.upsert');
        expect(item.containsKey('table'), isFalse);
        expect(item.containsKey('path'), isFalse);
        expect(item.containsKey('method'), isFalse);
      }
      expect(wire.last['idempotency_key'], second.idempotencyKey);
      expect(wire.last['semantic_digest'], second.semanticDigest);
      await after.db.close();
    },
  );

  test(
    '$_req FR-009 NOT_PROVEN (purge recovery, one accepted append under server dedup and visible rejection unproven): a local save claims no server commitment and a custody '
    'change after restart shows an explicit lock recovery',
    () async {
      // (1) A local save is "saved on this device", never a server commit.
      final h = Harness();
      final offlineSave = await RoundSaveService.withDeps(
        intents: IntentSaveContext(
          partition: () => h.active,
          author: h.author,
          sendNow: h.dispatcher.sendNow,
          isOnline: () => false,
        ),
        newRoundId: () => _roundId,
      ).saveRound(
        checkpoint: 'Main Gate',
        status: 'clear',
        now: () => DateTime.utc(2026, 11, 12, 9, 30),
      );
      expect(offlineSave.success, isTrue);
      expect(offlineSave.savedOffline, isTrue);
      expect(h.transport.sentBatches, isEmpty);
      final retained = (await h.store.load(partitionA)).intents.single;
      expect(retained.state, IntentState.queued);
      expect(intentSaveVerdict(retained.state), IntentSaveVerdict.queued);
      expect(
        intentSaveVerdict(retained.state) == IntentSaveVerdict.saved,
        isFalse,
      );

      // (2) A custody change (the sealing key is gone) after a restart shows
      // the intent as an explicit lock, never as purged work.
      final file = tempDbFile();
      final before = Harness(db: fileDb(file));
      final intent = await before.attendance();
      await before.db.close();

      final after = Harness(db: fileDb(file));
      after.sealer.failing = true;
      final snapshot = await after.store.load(partitionA);
      expect(snapshot.intents, isEmpty);
      expect(snapshot.locked, hasLength(1));
      expect(snapshot.locked.single.intentId, intent.intentId);
      expect(snapshot.locked.single.reason, 'seal');
      expect(
        await after.rowCount(),
        1,
        reason: 'the retained work must not be purged silently',
      );
      expect((await after.store.load(partitionB)).intents, isEmpty);
      expect((await after.store.load(partitionB)).locked, isEmpty);
      await after.db.close();

      // (3) A local message replay carries one append identity; a malformed
      // queued message is a visible rejection, never a silent drop.
      final api = _RecordingApiClient();
      final repository = MessagesRepository(api);
      final queued = SyncOperation(
        id: 'message_$_clientMessageId',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: _clientMessageId,
        tenantId: 'tenant-1',
        userId: 'teacher-a',
        data: const {
          'conversationId': _conversationId,
          'content': 'queued offline',
          'clientMessageId': _clientMessageId,
          'contentType': 'text',
        },
      );
      await replayMessageChannelOperation(repository, queued);
      await replayMessageChannelOperation(repository, queued);
      expect(api.posts, hasLength(2));
      for (final post in api.posts) {
        expect(post['clientMessageId'], _clientMessageId);
        expect(post['conversationId'], _conversationId);
      }
      final localCopies = queuedMessagesForConversation(
        operations: [queued],
        tenantId: 'tenant-1',
        userId: 'teacher-a',
        conversationId: _conversationId,
      );
      expect(localCopies, hasLength(1));
      expect(localCopies.single.clientMessageId, _clientMessageId);

      final malformed = SyncOperation(
        id: 'conversation-local-1',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'direct:recipient-1',
        tenantId: 'tenant-1',
        userId: 'teacher-a',
        data: const {
          'offlineAction': 'createConversation',
          'participantIds': <String>[],
          'type': 'direct',
        },
      );
      await expectLater(
        replayMessageChannelOperation(repository, malformed),
        throwsA(isA<FormatException>()),
      );
      expect(api.posts, hasLength(2));
    },
  );
}
