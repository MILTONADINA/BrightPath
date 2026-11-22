import 'dart:convert';

import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

const _sessionKey = 'sb-goyccjlekcczyyjipcqx-auth-token';

/// Holds only the adapter entry; the retired FR-022 keys are always absent.
///
/// The Keychain accessibility is part of the item query, so the pre-R95 policy
/// copy has its own slot: these tests seed no legacy item.
class _MigrationStorage extends Fake implements FlutterSecureStorage {
  static const currentPolicy = 'first_unlock_this_device';
  static const legacyPolicy = 'unlocked';

  String? value;
  String? legacyValue;
  bool failWrite = false;
  bool dropWrite = false;
  bool failRead = false;
  int sessionReads = 0;
  int writes = 0;
  void Function()? beforeCasRead;

  bool _legacy(AppleOptions? iOptions) =>
      iOptions?.accessibility?.name == legacyPolicy;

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
    if (failRead) throw StateError('locked');
    if (_legacy(iOptions)) return key == _sessionKey ? legacyValue : null;
    if (key == _sessionKey && ++sessionReads == 2) beforeCasRead?.call();
    return key == _sessionKey ? value : null;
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
    if (key != _sessionKey) return;
    if (_legacy(iOptions)) {
      legacyValue = null;
    } else {
      value = null;
    }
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
    if (failWrite) throw StateError('locked');
    writes++;
    if (dropWrite || key != _sessionKey) return;
    if (_legacy(iOptions)) {
      legacyValue = value;
    } else {
      this.value = value;
    }
  }
}

class _LegacyPreferences extends Fake implements SharedPreferences {
  String? value = 'legacy';
  bool removeSucceeds = false;
  bool retainedAfterRemoval = false;

  @override
  String? getString(String key) => value;
  @override
  bool containsKey(String key) => value != null;
  @override
  Future<void> reload() async {}
  @override
  Future<bool> remove(String key) async {
    if (removeSucceeds && !retainedAfterRemoval) value = null;
    return removeSucceeds;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  const key = _sessionKey;

  SecureSupabaseLocalStorage build() =>
      SecureSupabaseLocalStorage(persistSessionKey: key);

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    SharedPreferences.setMockInitialValues({});
  });

  group('SecureSupabaseLocalStorage', () {
    for (final replacement in <String?>[
      null,
      '{"refresh_token":"new","bp_generation":"new-generation"}',
      '{"refresh_token":"rotated","bp_generation":"old-generation"}',
    ]) {
      for (final generation in ['', ',"bp_generation":"old-generation"']) {
        test('ADR-012 4.2 F1 migration refuses a changed entry '
            '(replacement=$replacement, generation=$generation)', () async {
          final secure = _MigrationStorage()
            ..value = '{"access_token":"old","refresh_token":"old"$generation}';
          secure.beforeCasRead = () => secure.value = replacement;
          await expectLater(
            migrateToSingleCustody(secure, key),
            throwsStateError,
          );
          expect(secure.value, replacement);
          expect(secure.writes, 0);
          await migrateToSingleCustody(secure, key);
          expect(secure.value, replacement);
        });
      }
    }

    test('SEC-STORE-AC-001 ADR-012 4.2 migration verifies read-back and retries',
        () async {
      final secure = _MigrationStorage()
        ..value = '{"access_token":"old","refresh_token":"refresh"}'
        ..dropWrite = true;
      await expectLater(migrateToSingleCustody(secure, key), throwsStateError);
      expect(secure.writes, 1);
      secure.dropWrite = false;
      await migrateToSingleCustody(secure, key);
      expect(carriesReusableAccessToken(secure.value), isFalse);
      expect(persistedRefreshToken(secure.value), 'refresh');
      expect(secure.writes, 2);
      await migrateToSingleCustody(secure, key);
      expect(secure.writes, 2);
    });

    test('persistSession stores only the refresh-only representation (FR-023)',
        () async {
      final storage = build();
      const session = '{"refresh_token":"rt-123","access_token":"at-123"}';

      expect(await storage.hasAccessToken(), isFalse);

      await storage.persistSession(session);

      expect(await storage.hasAccessToken(), isTrue);
      final persisted = await storage.accessToken();
      expect(persisted, isNot(contains('at-123')));
      final decoded = json.decode(persisted!) as Map<String, dynamic>;
      expect(decoded['refresh_token'], 'rt-123');
      expect(decoded['access_token'], refreshOnlyAccessPlaceholder);
    });

    test('removePersistedSession clears the persisted session', () async {
      final storage = build();
      await storage.persistSession('{"refresh_token":"rt-xyz"}');

      await storage.removePersistedSession();

      expect(await storage.hasAccessToken(), isFalse);
      expect(await storage.accessToken(), isNull);
    });

    test('initialize migrates a legacy plaintext session out of shared_prefs',
        () async {
      const legacy = '{"refresh_token":"legacy-rt"}';
      SharedPreferences.setMockInitialValues({key: legacy});
      final storage = build();

      await storage.initialize();

      // Moved into secure storage...
      expect(await storage.accessToken(), legacy);
      // ...and scrubbed from the plaintext shared_prefs copy.
      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getString(key), isNull);
    });

    test('initialize does not clobber an existing secure session', () async {
      const secure = '{"refresh_token":"secure-rt"}';
      SharedPreferences.setMockInitialValues({key: 'stale-plaintext'});
      final storage = build();
      await storage.persistSession(secure);

      await storage.initialize();

      expect(await storage.accessToken(), secure);
      final prefs = await SharedPreferences.getInstance();
      expect(prefs.getString(key), isNull);
    });

    test('initialize is a no-op on a fresh install (no legacy session)',
        () async {
      final storage = build();

      await storage.initialize();

      expect(await storage.hasAccessToken(), isFalse);
    });

    for (final failure in ['read', 'write', 'readback']) {
      test('failed $failure preserves plaintext for an explicit retry',
          () async {
        SharedPreferences.setMockInitialValues({key: 'legacy'});
        final secure = _MigrationStorage()
          ..failRead = failure == 'read'
          ..failWrite = failure == 'write'
          ..dropWrite = failure == 'readback';
        final storage = SecureSupabaseLocalStorage(
          persistSessionKey: key,
          secureStorage: secure,
        );
        await expectLater(storage.initialize(), throwsStateError);
        expect(
          (await SharedPreferences.getInstance()).getString(key),
          'legacy',
        );
        secure
          ..failRead = false
          ..failWrite = false
          ..dropWrite = false;
        await storage.initialize();
        expect(secure.value, 'legacy');
        expect((await SharedPreferences.getInstance()).getString(key), isNull);
      });
    }

    for (final retained in [false, true]) {
      test('cleanup failure (retained=$retained) blocks and remains retryable',
          () async {
        final secure = _MigrationStorage()..value = 'newer-secure';
        final prefs = _LegacyPreferences()
          ..removeSucceeds = retained
          ..retainedAfterRemoval = retained;
        final storage = SecureSupabaseLocalStorage(
          persistSessionKey: key,
          secureStorage: secure,
          legacyPreferences: () async => prefs,
        );
        await expectLater(storage.initialize(), throwsStateError);
        expect(secure.value, 'newer-secure');
        expect(prefs.value, 'legacy');
        prefs
          ..removeSucceeds = true
          ..retainedAfterRemoval = false;
        await storage.initialize();
        expect(secure.value, 'newer-secure');
        expect(prefs.value, isNull);
      });
    }
  });
}
