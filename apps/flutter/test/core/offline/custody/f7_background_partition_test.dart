// ADR-012 F7 proof of the background partition fence. The WorkManager entry
// point (runBackgroundSyncTask) reads its partition through
// storedSessionPartition and builds its dispatcher through
// sessionIntentDispatcher. These tests run that real path with a fake secure
// storage that holds only the keys each case sets, and check the outbound call
// count on the fake transport and the rows left in the database.

import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/background_sync.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_session_dispatcher.dart';
import 'package:flutter_test/flutter_test.dart';

import '../intent/intent_test_support.dart';
import 'custody_stack.dart';

const _genA = 'gen-A';

/// A stack on a file-backed database holding one typed intent of partition A
/// (teacher-a, tenant-1, school-1), captured under [_genA].
Future<({CustodyStack stack, File file, OperationIntent intent})>
    _capturedStack() async {
  final file = tempDbFile();
  final db = fileDb(file);
  addTearDown(db.close);
  final stack = CustodyStack(storage: storageUnder(_genA), db: db);
  final intent = await stack.capture();
  expect(intent.captureGeneration, _genA);
  return (stack: stack, file: file, intent: intent);
}

/// The WorkManager task body, exactly as the OS runs it, on the same file.
Future<void> _runWorker(CustodyStack stack, File file) async {
  final reported = await runBackgroundSyncTask(
    storage: stack.storage,
    databaseFactory: () async => fileDb(file),
    api: ApiClient(storage: stack.storage)
      ..dio.httpClientAdapter = stack.backend,
    intentDio: stack.dio,
    gate: gateAll,
    sealer: FakeSealer(),
  );
  expect(reported, isTrue, reason: 'the WorkManager task must run cleanly');
}

/// The one typed row is still in [state] with no attempt, and no other row
/// was created or removed in the database.
Future<void> _expectOneRowUntouched(
  CustodyStack stack,
  OperationIntent intent,
  IntentState state,
) async {
  final all = await stack.db.select(stack.db.offlineIntents).get();
  expect(all.length, 1, reason: 'a row was deleted or created');
  final row = (await stack.intents()).single;
  expect(row.intentId, intent.intentId);
  expect(row.state, state);
  // A row never sent keeps zero attempts; a committed row was sent once.
  if (state == IntentState.queued) expect(row.attempts, 0);
  expect(row.captureGeneration, _genA);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('ADR-012 F7 background partition fence (storedSessionPartition)', () {
    test('storedSessionPartition is the partition only when all three keys '
        'are present', () async {
      final s = await _capturedStack();
      expect(
        await storedSessionPartition(s.stack.storage),
        partitionA,
      );
      await s.stack.storage.delete(key: syncUserIdKey);
      expect(await storedSessionPartition(s.stack.storage), isNull);
    });

    test('(a) no user key: the background run sends nothing and leaves the '
        'row queued', () async {
      final s = await _capturedStack();
      await s.stack.storage.delete(key: syncUserIdKey);
      await _runWorker(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: 'sent with no user key');
      await _expectOneRowUntouched(s.stack, s.intent, IntentState.queued);
    });

    test('(b) tenant key missing: the background run sends nothing and leaves '
        'the row queued', () async {
      final s = await _capturedStack();
      await s.stack.storage.delete(key: syncTenantIdKey);
      await _runWorker(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: 'sent with no tenant key');
      await _expectOneRowUntouched(s.stack, s.intent, IntentState.queued);
    });

    test('(b) school key missing: the background run sends nothing and leaves '
        'the row queued', () async {
      final s = await _capturedStack();
      await s.stack.storage.delete(key: syncOrganizationIdKey);
      await _runWorker(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: 'sent with no school key');
      await _expectOneRowUntouched(s.stack, s.intent, IntentState.queued);
    });

    test("(c) principal B's keys do not drain principal A's rows, which are "
        'neither sent nor deleted', () async {
      final s = await _capturedStack();
      await s.stack.storage.write(key: syncUserIdKey, value: 'teacher-b');
      await _runWorker(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: "principal B drained A's row");
      await _expectOneRowUntouched(s.stack, s.intent, IntentState.queued);
    });

    test('(d) the same principal in another school does not drain the first '
        "school's rows, which are neither sent nor deleted", () async {
      final s = await _capturedStack();
      await s.stack.storage.write(key: syncOrganizationIdKey, value: 'school-2');
      await _runWorker(s.stack, s.file);
      expect(s.stack.batchSends, 0, reason: "school 2 drained school 1's row");
      await _expectOneRowUntouched(s.stack, s.intent, IntentState.queued);
    });

    test('(e) all three keys match: the row is sent once and a second run '
        'sends nothing', () async {
      final s = await _capturedStack();
      expect(await storedSessionPartition(s.stack.storage), partitionA);
      await _runWorker(s.stack, s.file);
      expect(s.stack.batchSends, 1, reason: 'the matching row was not sent');
      await _expectOneRowUntouched(s.stack, s.intent, IntentState.committed);
      await _runWorker(s.stack, s.file);
      expect(s.stack.batchSends, 1, reason: 'a second run re-sent the row');
      await _expectOneRowUntouched(s.stack, s.intent, IntentState.committed);
    });
  });
}
