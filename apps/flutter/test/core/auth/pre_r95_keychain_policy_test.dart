// ADR-012 3 "Legacy data": the pre-R95 storage policy is migrated with
// read-back verification and then deleted; failure blocks admission
// (INV-SEC-024). flutter_secure_storage includes kSecAttrAccessible in every
// item query (app_secure_storage.dart), so a current-policy read or delete
// cannot see, move or remove the entry a pre-R95 release wrote under
// `unlocked`.
import 'dart:convert';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

const _key = 'sb-goyccjlekcczyyjipcqx-auth-token';
const _currentPolicy = 'first_unlock_this_device';
const _legacyPolicy = 'unlocked';

String _slot(String policy, String key) => '$policy|$key';

const _legacySession = '{"access_token":"at-pre-r95-REUSABLE",'
    '"refresh_token":"rt-legacy","token_type":"bearer","expires_in":3600,'
    '"expires_at":1700000000,"provider_token":"pt-pre-r95",'
    '"user":{"id":"user-pre-r95"}}';

/// Keychain stand-in: an item is identified by key AND accessibility, because
/// the platform query carries kSecAttrAccessible.
class _PolicyKeychain extends Fake implements FlutterSecureStorage {
  _PolicyKeychain({this.currentPolicy = _currentPolicy});

  final String currentPolicy;

  /// '$policy|$key' -> stored value.
  final Map<String, String> items = {};
  bool dropSessionWrites = false;
  bool dropDeletes = false;

  /// The item a pre-R95 release wrote.
  void seedLegacy(String key, String value) =>
      items[_slot(_legacyPolicy, key)] = value;

  String _policy(AppleOptions? iOptions) =>
      iOptions?.accessibility?.name ?? currentPolicy;

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async =>
      items[_slot(_policy(iOptions), key)];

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
    if (dropSessionWrites) return;
    if (value == null) {
      items.remove(_slot(_policy(iOptions), key));
    } else {
      items[_slot(_policy(iOptions), key)] = value;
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
    if (dropDeletes) return;
    items.remove(_slot(_policy(iOptions), key));
  }
}

void main() {
  String? current(_PolicyKeychain storage) =>
      storage.items[_slot(_currentPolicy, _key)];

  test('the app policy is the one the fixture models', () {
    expect(appSecureStorage.iOptions.accessibility!.name, _currentPolicy);
    expect(legacyWhenUnlockedIOSOptions.accessibility!.name, _legacyPolicy);
  });

  test('ADR-012 3 a pre-R95 session is migrated into custody, old copy deleted',
      () async {
    final storage = _PolicyKeychain()..seedLegacy(_key, _legacySession);

    await migrateToSingleCustody(storage, _key);

    final migrated = current(storage);
    expect(migrated, isNotNull, reason: 'the legacy session must be adopted');
    expect(carriesReusableAccessToken(migrated), isFalse);
    expect(persistedRefreshToken(migrated), 'rt-legacy');
    expect(jsonDecode(migrated!)['provider_token'], isNull);
    expect(
      storage.items.keys,
      [_slot(_currentPolicy, _key)],
      reason: 'the pre-R95 copy must be gone, not left behind',
    );

    // Idempotent, as the migration is retried on every admitted start.
    await migrateToSingleCustody(storage, _key);
    expect(storage.items.keys, [_slot(_currentPolicy, _key)]);
    expect(current(storage), migrated);
  });

  test('ADR-012 3 logout purges the pre-R95 copy a current-policy delete misses',
      () async {
    final storage = _PolicyKeychain()
      ..seedLegacy(_key, _legacySession)
      ..items[_slot(_currentPolicy, _key)] = '{"refresh_token":"rt-current"}';

    await NativeSessionEntryWriter(storage, _key).delete();

    expect(storage.items, isEmpty);
  });

  test('ADR-012 3 an unverifiable delete is reported, never silently skipped',
      () async {
    final storage = _PolicyKeychain()
      ..items[_slot(_currentPolicy, _key)] = '{"refresh_token":"rt-current"}'
      ..dropDeletes = true;

    await expectLater(
      NativeSessionEntryWriter(storage, _key).delete(),
      throwsStateError,
    );
    expect(storage.items, isNotEmpty);
  });

  test('ADR-012 3 an unverifiable adoption blocks admission, source intact',
      () async {
    final storage = _PolicyKeychain()
      ..seedLegacy(_key, _legacySession)
      ..dropSessionWrites = true;

    await expectLater(migrateToSingleCustody(storage, _key), throwsStateError);
    expect(storage.items[_slot(_legacyPolicy, _key)], _legacySession);
  });

  test('a store that ignores accessibility (Android) keeps its one entry',
      () async {
    // Android applies one policy, so both reads return the same item. There is
    // no second copy: the entry must be rewritten, never deleted.
    final storage = _PolicyKeychain(currentPolicy: _legacyPolicy)
      ..items[_slot(_legacyPolicy, _key)] = _legacySession;

    await migrateToSingleCustody(storage, _key);

    expect(storage.items.keys, [_slot(_legacyPolicy, _key)]);
    final kept = storage.items[_slot(_legacyPolicy, _key)];
    expect(carriesReusableAccessToken(kept), isFalse);
    expect(persistedRefreshToken(kept), 'rt-legacy');
  });
}
