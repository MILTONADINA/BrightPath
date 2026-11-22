// F-4 (ADR-012 7/8, CLAUDE.md rule 3): a build with custody disabled must not
// leave a usable provider credential at rest — the debug-opt-in build's entry
// is purged at boot, not merely ignored.
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../helpers/boot_custody_harness.dart';
import '../../helpers/fake_secure_storage.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    await initSupabaseForBootTests();
  });

  tearDownAll(() => Supabase.instance.dispose());

  test('a build with custody disabled purges a credential left at rest',
      () async {
    final storage = FakeSecureStorage()
      ..seed(t2CustodyKey, '{"refresh_token":"rt-secret"}');
    t2Authority(storage, activation: NativeCustodyActivation.disabled);

    final container = await bootCustodyApp(storage);

    expect(storage.rawRead(t2CustodyKey), isNull);
    expect(container.read(authProvider).status, AuthStatus.unauthenticated);
  });
}
