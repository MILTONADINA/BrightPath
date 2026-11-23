// ADR-012 F11 — offline cold start without the session (ADR-012 section 6,
// feature 57 FR-010).
//
// The session entry is unreadable (locked/invalidated keychain) or revoked
// (absent). A cold start must still open the Drift file, read the signed-in
// partition's retained intents and capture new ones, and an attempted drain
// must not destroy the unreadable entry or the queue.

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';
import '../intent/intent_test_support.dart';
import 'custody_stack.dart';

/// Platform channel fake whose session entry cannot be read or deleted.
class _LockedSessionStorage extends FakeSecureStorage {
  final List<String> deletes = [];

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    if (key == nativeSessionPersistKey()) {
      throw StateError('keychain locked');
    }
    return super.read(key: key);
  }

  @override
  Future<void> delete({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    deletes.add(key);
    return super.delete(key: key);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'F11 ADR-012-S6 BP-OFFLINE-STORAGE-ARCHITECTURE-001 cold start with an unreadable session entry opens '
      'Drift, reads retained work, captures offline and destroys nothing',
      () async {
    final file = tempDbFile();
    // Before the restart: one intent retained by the signed-in teacher.
    final firstRun = fileDb(file);
    final retained = await CustodyStack(db: firstRun).capture();
    await firstRun.close();

    final storage = _LockedSessionStorage()
      ..seed(nativeSessionPersistKey(), adapterValue('old-refresh'))
      ..seed(syncUserIdKey, 'teacher-a')
      ..seed(syncTenantIdKey, 'tenant-1');
    final db = fileDb(file);
    addTearDown(db.close);
    final stack = CustodyStack(
      db: db,
      storage: storage,
      backend: backendUnauthorized,
      // Nothing in memory, so a send would need the locked entry.
      coldStart: true,
    );

    final read = await stack.intents();
    expect(read.single.intentId, retained.intentId);
    final captured = await stack.capture(
      recordId: '55555555-5555-4555-8555-555555555555',
    );
    // Reads added by the authority's cross-isolate lock must preserve the
    // worker's typed unavailable contract, not leak a platform exception.
    await expectLater(
      stack.authority.refresh(),
      throwsA(isA<SessionRefreshUnavailable>()),
    );
    await stack.dispatcher.drain();

    // Only retired legacy duplicate keys may be swept; never the session
    // entry or the sync fence.
    expect(storage.deletes, isNot(contains(nativeSessionPersistKey())));
    expect(storage.deletes, isNot(contains(syncUserIdKey)));
    expect(storage.deletes, isNot(contains(syncTenantIdKey)));
    expect(storage.rawRead(nativeSessionPersistKey()), isNotNull);
    expect(storage.rawRead(syncUserIdKey), 'teacher-a');
    final after = await stack.intents();
    expect(
      after.map((i) => i.intentId),
      [retained.intentId, captured.intentId],
    );
    expect(after.map((i) => i.state), everyElement(IntentState.queued));
    expect(after.map((i) => i.attempts), everyElement(0));
    expect(stack.provider.requests, isEmpty);
  });

  test(
      'F11 ADR-012-S6 BP-OFFLINE-STORAGE-ARCHITECTURE-001 cold start after revocation (no session entry) '
      'still opens Drift, reads the partition and keeps the queue on a drain', () async {
    final file = tempDbFile();
    final firstRun = fileDb(file);
    final retained = await CustodyStack(db: firstRun).capture();
    await firstRun.close();

    final db = fileDb(file);
    addTearDown(db.close);
    final stack = CustodyStack(
      db: db,
      storage: FakeSecureStorage(),
      backend: backendUnauthorized,
      coldStart: true,
    );
    // A drain without any credential loses no queued work.
    await stack.dispatcher.drain();
    final read = await stack.intents(partitionA);
    expect(read.single.intentId, retained.intentId);
    expect(read.single.state, IntentState.queued);
  });

  test(
      'F11 NOT_PROVEN (partition resolution without the session: '
      'intentPartitionResolverProvider derives the partition from authProvider '
      'state, whose offline hydration from the cached identity when the '
      'session entry is unreadable is owned by lib/core/auth) — today the '
      'store reads whichever partition it is given, with no session input',
      () async {
    final db = memoryDb();
    addTearDown(db.close);
    final stack = CustodyStack(
      db: db,
      storage: FakeSecureStorage(),
      coldStart: true,
    );
    await stack.capture();
    expect(await stack.intents(partitionA), hasLength(1));
    expect(await stack.intents(partitionB), isEmpty);
  });
}
