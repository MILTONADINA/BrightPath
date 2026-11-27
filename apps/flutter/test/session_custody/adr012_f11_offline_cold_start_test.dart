// ADR-012 F11 — offline cold start without the session.
//
// Falsifier: "Session entry unreadable or revoked. Fail if the database cannot
// open or scoped reads fail."
//
// ADR-012 section 8 tells two unreadable states apart:
//   * locked (keychain locked before first unlock, keystore temporarily
//     unavailable, or any failure not positively recognised): no principal is
//     restored, the entry is kept and retried, nothing is deleted;
//   * invalidated (key permanently invalidated or corrupt ciphertext): treated
//     as no credential — the entry is deleted (verified), an identifier-free
//     diagnostic is emitted, the next refresh finds no credential so the app
//     goes to typed sign-in, and the queue stays fenced to its owner.
// In both states the Drift store reopens from disk and serves only the
// signed-in partition. Failures are shaped exactly as flutter_secure_storage
// reports them on iOS (OSStatus in `details`) and Android (Java stack trace
// in `details`).

import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/storage/secure_entry_read_failure.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/custody/custody_stack.dart';
import '../core/offline/intent/intent_test_support.dart';
import 'adr012_f11_support.dart';

PlatformException ios(int status) => PlatformException(
      code: iosSecurityResultCode,
      message: 'Code: $status',
      details: status,
    );

PlatformException android(String exceptionClass) => PlatformException(
      code: androidExceptionCode,
      message: 'Unknown error',
      details: '$exceptionClass\n\tat com.it_nomads.FlutterSecureStorage.read',
    );

final lockedFailures = <String, PlatformException>{
  'iOS errSecInteractionNotAllowed': ios(iosInteractionNotAllowed),
  'iOS unrecognised OSStatus': ios(-34018),
  'Android UserNotAuthenticatedException': android(
    'android.security.keystore.UserNotAuthenticatedException',
  ),
  'Android unrecognised exception': android('java.io.IOException'),
  'Android locked and invalidated markers together': android(
    'android.security.keystore.UserNotAuthenticatedException\n'
    'Caused by: javax.crypto.AEADBadTagException',
  ),
  'unknown channel code': PlatformException(code: 'locked'),
  'invalidated status under an unknown code': PlatformException(
    code: 'other',
    details: -26275,
  ),
};

final invalidatedFailures = <String, PlatformException>{
  'iOS errSecDecode': ios(-26275),
  'Android KeyPermanentlyInvalidatedException': android(
    'android.security.keystore.KeyPermanentlyInvalidatedException',
  ),
  'Android AEADBadTagException': android('javax.crypto.AEADBadTagException'),
  'Android BadPaddingException': android('javax.crypto.BadPaddingException'),
};

Future<(CustodyStack, OperationIntent)> coldStart(
  UnreadableSessionStorage storage,
) async {
  final file = tempDbFile();
  final firstRun = fileDb(file);
  final retained = await CustodyStack(db: firstRun).capture();
  await firstRun.close();
  final db = fileDb(file);
  addTearDown(db.close);
  final stack = CustodyStack(
    db: db,
    storage: storage,
    backend: backendUnauthorized,
    coldStart: true,
  );
  return (stack, retained);
}

/// The Drift store reopened from disk, still serves the scoped queued intent,
/// a drain sends nothing, and another principal's partition reads nothing.
Future<void> expectScopedStoreServes(
  CustodyStack stack,
  OperationIntent retained,
) async {
  await stack.dispatcher.drain();
  final read = await stack.intents(partitionA);
  expect(read.single.intentId, retained.intentId);
  expect(read.single.state, IntentState.queued);
  expect(read.single.attempts, 0);
  expect(await stack.intents(partitionB), isEmpty);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  for (final MapEntry(key: name, value: failure) in lockedFailures.entries) {
    test('ADR-012 F11 locked ($name): no principal, entry kept, Drift store '
        'opens and serves scoped reads, refresh stays indeterminate', () async {
      final storage = seededUnreadable(failure);
      final events = recordDiagnostics();
      final (stack, retained) = await coldStart(storage);

      expect(await stack.authority.restoredSession(), isNull);
      await expectScopedStoreServes(stack, retained);
      // Retry, not revocation: the next refresh is indeterminate.
      await expectLater(
        stack.authority.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(stack.provider.requests, isEmpty);
      // Negative: nothing destroyed, nothing reported as invalidated.
      expect(storage.deletes, isNot(contains(nativeSessionPersistKey())));
      expect(stack.custodyIntact, isTrue);
      expect(events, isEmpty);
    });
  }

  for (final MapEntry(key: name, value: failure)
      in invalidatedFailures.entries) {
    test('ADR-012 F11 invalidated ($name): entry deleted, identifier-free '
        'diagnostic, typed sign-in, queue fenced, Drift store opens', () async {
      final storage = seededUnreadable(failure);
      final events = recordDiagnostics();
      final (stack, retained) = await coldStart(storage);

      expect(await stack.authority.restoredSession(), isNull);
      expect(storage.deletes, contains(nativeSessionPersistKey()));
      expect(storage.rawRead(nativeSessionPersistKey()), isNull);
      expect(events, [SecureEntryDiagnostic.sessionEntryInvalidatedDeleted]);
      // Treated as no credential: refresh finds none, no provider call, so
      // the boot path goes to typed sign-in (auth_hydration rejected branch).
      expect(await stack.authority.refresh(), isNull);
      expect(stack.provider.requests, isEmpty);
      expect(await stack.authority.accessTokenForTransport(), isNull);
      // Invalidation itself deletes only the session entry: the sync fence
      // and the queue are untouched, and no generation remains to send under.
      expect(await persistedSessionGeneration(storage), isNull);
      expect(storage.rawRead(syncUserIdKey), 'teacher-a');
      expect(storage.rawRead(syncTenantIdKey), 'tenant-1');
      // The queue stays fenced to its owner: a drain releases no credential
      // and neither consumes nor loses the queued intent.
      await expectScopedStoreServes(stack, retained);
      for (final send in stack.backend.to('/sync/intents/batch')) {
        expect(send.headers.containsKey('Authorization'), isFalse);
      }
    });
  }

  test('ADR-012 F11 negative: an invalidated entry whose delete fails is '
      'reported, restores nothing and keeps the Drift store usable', () async {
    final storage = seededUnreadable(ios(-26275))..failDeletes = true;
    final events = recordDiagnostics();
    final (stack, retained) = await coldStart(storage);

    expect(await stack.authority.restoredSession(), isNull);
    expect(events, [
      SecureEntryDiagnostic.sessionEntryInvalidatedDeleteFailed,
    ]);
    await expectScopedStoreServes(stack, retained);
  });

  test('ADR-012 F11 negative: diagnostics carry no identifiers', () {
    for (final event in SecureEntryDiagnostic.values) {
      for (final secret in ['teacher-a', 'tenant-1', 'old-refresh', 'sb-']) {
        expect(event.name, isNot(contains(secret)));
      }
    }
  });

  test('ADR-012 F11: after revocation (no session entry) the Drift store still '
      'opens and a drain loses no queued work', () async {
    final storage = UnreadableSessionStorage(null);
    final events = recordDiagnostics();
    final (stack, retained) = await coldStart(storage);
    expect(await stack.authority.restoredSession(), isNull);
    await expectScopedStoreServes(stack, retained);
    expect(events, isEmpty);
  });
}
