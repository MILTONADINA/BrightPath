// F-2 (ADR-012 4.3/6, INV-SEC-025): an offline cold start must open the app on
// the last-known principal and the offline identity lease, not dead-end on
// /login with custody intact. An explicit provider rejection still goes to
// typed sign-in.
import 'dart:convert';

import 'package:brightpath/core/auth/offline_identity_lease.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/router/app_router_redirect.dart';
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

  test('an offline cold start restores the lease identity, not /login',
      () async {
    final entry = refreshOnlyEntry('rt-1');
    final storage = FakeSecureStorage()
      ..seed(t2CustodyKey, entry)
      ..seed(
        'auth_identity_$t2UserId',
        jsonEncode(
          newOfflineIdentityLease(
            roles: const ['teacher'],
            tenantId: 'tenant-1',
            tenantTimezone: 'Africa/Nairobi',
            now: DateTime.now().toUtc(),
          ),
        ),
      );
    t2Authority(
      storage,
      activation: NativeCustodyActivation.enabledForTesting,
      refresher: unreachableRefresh(storage),
    );

    final container = await bootCustodyApp(storage);
    final state = container.read(authProvider);

    expect(
      state.status,
      AuthStatus.authenticated,
      reason: 'custody + a live lease must open the app offline',
    );
    expect(state.user?.id, t2UserId);
    expect(state.roles, ['teacher']);
    expect(state.tenantId, 'tenant-1');
    expect(redirectForAuthState(state, '/attendance'), isNull);
    // Indeterminate refresh: the credential stays, unchanged.
    expect(storage.rawRead(t2CustodyKey), entry);
  });

  test('a rejected refresh clears custody instead of showing a live session',
      () async {
    final storage = FakeSecureStorage()
      ..seed(t2CustodyKey, refreshOnlyEntry('rt-revoked'));
    t2Authority(
      storage,
      activation: NativeCustodyActivation.enabledForTesting,
      refresher: CountingRefresh(storage),
    );

    final container = await bootCustodyApp(storage);

    expect(container.read(authProvider).status, AuthStatus.unauthenticated);
    expect(container.read(authProvider).user, isNull);
    expect(storage.rawRead(t2CustodyKey), isNull);
  });
}
