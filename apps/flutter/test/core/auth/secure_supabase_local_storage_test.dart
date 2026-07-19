import 'package:brightpath/core/auth/secure_supabase_local_storage.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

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
    });

    test('initialize is a no-op on a fresh install (no legacy session)',
        () async {
      final storage = build();

      await storage.initialize();

      expect(await storage.hasAccessToken(), isFalse);
    });
  });
}
