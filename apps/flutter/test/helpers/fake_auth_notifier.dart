// test/helpers/fake_auth_notifier.dart
//
// Fake AuthNotifier returning a fixed AuthState so build() never reaches
// Supabase.instance (the real notifier's build() kicks off Supabase auth).

import 'package:brightpath/core/auth/auth_service.dart';

class FakeAuthNotifier extends AuthNotifier {
  final String? fakeTenantId;
  final List<String> fakeRoles;

  FakeAuthNotifier({
    this.fakeTenantId = 'tenant-1',
    this.fakeRoles = const ['nurse'],
  });

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: fakeRoles,
        tenantId: fakeTenantId,
      );
}
