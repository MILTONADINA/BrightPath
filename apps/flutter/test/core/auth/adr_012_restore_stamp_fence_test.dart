// ADR-012 4.2 / F2(c): the session entry's generation is the fencing key. A
// logout deletes the entry under the authority's fence; a restore that started
// before that delete must not write the entry back afterwards.
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import 'native_custody_test_support.dart';

/// A refresh-only entry written before generations existed, which
/// [restoreForSdk] stamps with a generation on restore.
const _legacyEntry = '{"access_token":'
    '"eyJhbG...OjB9.",'
    '"refresh_token":"rt-legacy","token_type":"bearer","expires_in":0,'
    '"expires_at":0}';

/// Storage whose reads can interleave with another isolate's write, as a
/// logout delete landing between a read and the compare-and-swap that follows.
class _InterleavedStorage extends Fake implements FlutterSecureStorage {
  String? value;
  int sessionReads = 0;
  void Function(int read)? afterRead;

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
    if (key != custodyKey) return null;
    final result = value;
    afterRead?.call(++sessionReads);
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
    if (key == custodyKey) this.value = value;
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
    if (key == custodyKey) value = null;
  }
}

void main() {
  test('ADR-012 4.2 F2(c) a logout that deletes the entry mid-stamp is not '
      'resurrected', () async {
    final storage = _InterleavedStorage()..value = _legacyEntry;
    final authority = backgroundAuthority(storage, FakeTokenEndpoint());
    // The user's logout clears custody while the restore is in flight: the
    // entry is read, then deleted, then the restore tries to stamp it.
    storage.afterRead = (read) {
      if (read == 1) storage.value = null;
    };

    expect(await authority.sdkBridge.restoreForSdk(), isNull);
    expect(
      storage.value,
      isNull,
      reason: 'the deleted session must not be written back after logout',
    );
  });

  test('a legacy entry with no generation is stamped on restore', () async {
    final storage = _InterleavedStorage()..value = _legacyEntry;
    final authority = backgroundAuthority(storage, FakeTokenEndpoint());

    final restored = await authority.sdkBridge.restoreForSdk();

    expect(restored, isNotNull);
    expect(sessionGeneration(restored), isNotNull);
    expect(sessionGeneration(storage.value), sessionGeneration(restored));
    expect(persistedRefreshToken(storage.value), 'rt-legacy');
  });

  test('a current entry restored mid-change returns what is stored now',
      () async {
    final storage = _InterleavedStorage()
      ..value = '{"refresh_token":"rt-legacy"}';
    storage.afterRead = (read) {
      if (read == 1) {
        storage.value = '{"refresh_token":"rt-new","bp_generation":"gen-b"}';
      }
    };
    final authority = backgroundAuthority(storage, FakeTokenEndpoint());

    final restored = await authority.sdkBridge.restoreForSdk();

    expect(persistedRefreshToken(restored), 'rt-new');
    expect(sessionGeneration(restored), 'gen-b');
  });
}
