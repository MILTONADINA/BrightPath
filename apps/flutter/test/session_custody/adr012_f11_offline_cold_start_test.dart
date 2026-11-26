// ADR-012 F11 — offline cold start without the session.
//
// Falsifier: "Session entry unreadable or revoked. Fail if the database cannot
// open or scoped reads fail."
//
// Proved here against lib/: with the session entry unreadable (the platform
// throws) or absent (revoked), the authority restores no principal and
// deletes nothing, while the Drift store still opens from disk and serves the
// signed-in partition only.
//
// NOT_PROVEN: ADR-012 section 8 requires a locked entry to defer and an
// invalidated entry to be deleted, and says the two must be told apart first.
// native_session_restore.dart treats every PlatformException alike, so no
// invalidated entry is ever deleted.

import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/custody/custody_stack.dart';
import '../core/offline/intent/intent_test_support.dart';
import '../helpers/fake_secure_storage.dart';

/// The platform refuses to read the session entry with [code]; every other
/// entry is untouched. Deletes are recorded.
class _UnreadableSession extends FakeSecureStorage {
  _UnreadableSession(this.code);
  final String code;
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
      throw PlatformException(code: code, message: 'unreadable');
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

_UnreadableSession _seeded(String code) => _UnreadableSession(code)
  ..seed(nativeSessionPersistKey(), adapterValue('old-refresh'))
  ..seed(syncUserIdKey, 'teacher-a')
  ..seed(syncTenantIdKey, 'tenant-1');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'ADR-012 F11: with the session entry unreadable the Drift store reopens '
      'from disk and serves scoped reads, no principal is restored and nothing '
      'is deleted', () async {
    final file = tempDbFile();
    final firstRun = fileDb(file);
    final retained = await CustodyStack(db: firstRun).capture();
    await firstRun.close();

    final storage = _seeded('locked');
    final db = fileDb(file);
    addTearDown(db.close);
    final stack = CustodyStack(
      db: db,
      storage: storage,
      backend: backendUnauthorized,
      coldStart: true,
    );

    expect(await stack.authority.restoredSession(), isNull);
    final read = await stack.intents(partitionA);
    expect(read.single.intentId, retained.intentId);
    expect(read.single.state, IntentState.queued);
    await stack.dispatcher.drain();

    // Negative: the scope holds — another principal's partition reads nothing.
    expect(await stack.intents(partitionB), isEmpty);
    // Negative: nothing was destroyed by the unreadable entry or the drain.
    expect(storage.deletes, isNot(contains(nativeSessionPersistKey())));
    expect(storage.rawRead(nativeSessionPersistKey()), isNotNull);
    expect(storage.rawRead(syncUserIdKey), 'teacher-a');
    expect((await stack.intents()).single.attempts, 0);
  });

  test(
      'ADR-012 F11: after revocation (no session entry) the Drift store still '
      'opens and a drain loses no queued work', () async {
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
    expect(await stack.authority.restoredSession(), isNull);
    await stack.dispatcher.drain();
    final read = await stack.intents(partitionA);
    expect(read.single.intentId, retained.intentId);
    expect(read.single.state, IntentState.queued);
    expect(await stack.intents(partitionB), isEmpty);
  });

  test(
    'NOT_PROVEN ADR-012 F11: a locked and an invalidated session entry cannot '
    'be told apart (section 8), so an invalidated entry is never deleted',
    () async {
      final storage = _seeded('invalidated');
      final stack = CustodyStack(storage: storage, coldStart: true);
      expect(await stack.authority.restoredSession(), isNull);
      // ADR-012 section 8: an invalidated entry is deleted. Fails today.
      expect(storage.deletes, contains(nativeSessionPersistKey()));
    },
    skip: 'ADR-012 F11 locked-vs-invalidated distinction is absent from lib/: '
        'native_session_restore.dart catches every PlatformException alike',
  );
}
