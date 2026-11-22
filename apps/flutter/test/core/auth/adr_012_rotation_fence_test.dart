// ADR-012 4.2: every write of the session entry is a compare-and-swap, and a
// rotation writes only over the exact credential it spent. A same-generation
// replacement by another writer (a rotation, an SDK persist) must win, never be
// overwritten with the spent token.
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import 'native_custody_test_support.dart';

const _gen = 'gen-1';

/// Storage that reports current-policy reads, so a test can land another
/// writer's change in the gap between a read and the compare-and-swap.
class _InterleavedStorage extends Fake implements FlutterSecureStorage {
  final Map<String, String> entries = {};

  /// Fires once, after the value of one current-policy read was taken.
  void Function()? onRead;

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
    final result = entries[key];
    if (iOptions == null) onRead?.call();
    return result;
  }

  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    if (value == null) {
      entries.remove(key);
    } else {
      entries[key] = value;
    }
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
    entries.remove(key);
  }
}

NativeSessionAuthority _background(
  FlutterSecureStorage storage,
  FakeTokenEndpoint endpoint,
) => NativeSessionAuthority(
  storage,
  persistSessionKey: custodyKey,
  activation: NativeCustodyActivation.enabledForTesting,
  authClient: () => null,
  refresher: NativeSessionRefresh(
    storage,
    persistSessionKey: custodyKey,
    authClient: () => null,
    transport: Dio()..httpClientAdapter = endpoint,
  ),
);

void main() {
  test('ADR-012 4.2 a background rotation does not overwrite the rotation '
      'another writer persisted meanwhile', () async {
    final storage = _InterleavedStorage()
      ..entries[custodyKey] = '{"refresh_token":"rt-1","bp_generation":"$_gen"}';
    final endpoint = FakeTokenEndpoint();
    final authority = _background(storage, endpoint);
    // The first read after the token request is the post-response "did another
    // engine rotate meanwhile" check: land a rotation there, so only the
    // compare-and-swap can still see it.
    storage.onRead = () {
      if (endpoint.requests.isEmpty) return;
      storage
        ..onRead = null
        ..entries[custodyKey] =
            '{"refresh_token":"rt-2-from-sdk","bp_generation":"$_gen"}';
    };

    await expectLater(
      authority.refresh(),
      throwsA(isA<SessionRefreshUnavailable>()),
    );

    expect(
      persistedRefreshToken(storage.entries[custodyKey]),
      'rt-2-from-sdk',
      reason: 'the newer rotation must survive the spent credential',
    );
  });

  test('ADR-012 4.2 an SDK persist does not overwrite a rotation that landed '
      'meanwhile', () async {
    final storage = _InterleavedStorage()
      ..entries[custodyKey] = '{"refresh_token":"rt-1","bp_generation":"$_gen"}';
    final authority = _background(storage, FakeTokenEndpoint());
    final bridge = authority.sdkBridge;
    expect(await bridge.restoreForSdk(), isNotNull);
    // Another engine rotates while the SDK persist is in flight.
    storage.onRead = () {
      storage
        ..onRead = null
        ..entries[custodyKey] =
            '{"refresh_token":"rt-2-rotated","bp_generation":"$_gen"}';
    };

    await bridge.persistFromSdk(
      '{"refresh_token":"rt-3-from-sdk","access_token":"at-new-REUSABLE"}',
    );

    expect(
      persistedRefreshToken(storage.entries[custodyKey]),
      'rt-2-rotated',
      reason: 'the SDK persist merges onto the entry it read, not a newer one',
    );
  });
}
