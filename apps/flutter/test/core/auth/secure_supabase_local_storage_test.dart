import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _MigrationStorage extends Fake implements FlutterSecureStorage {
  String? value;
  bool failWrite = false;
  bool dropWrite = false;
  bool failRead = false;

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
    return value;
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
    if (!dropWrite) this.value = value;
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

  const key = 'sb-goyccjlekcczyyjipcqx-auth-token';

  SecureSupabaseLocalStorage build() =>
      SecureSupabaseLocalStorage(persistSessionKey: key);

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    SharedPreferences.setMockInitialValues({});
  });

  group('SecureSupabaseLocalStorage', () {
    test('persistSession → accessToken round-trips through secure storage',
        () async {
      final storage = build();
      const session = '{"refresh_token":"rt-123","access_token":"at-123"}';

      expect(await storage.hasAccessToken(), isFalse);

      await storage.persistSession(session);

      expect(await storage.hasAccessToken(), isTrue);
      expect(await storage.accessToken(), session);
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
