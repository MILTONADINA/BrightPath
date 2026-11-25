// test/helpers/fake_auth_notifier.dart
//
// Fake AuthNotifier returning a fixed AuthState so build() never reaches
// Supabase.instance (the real notifier's build() kicks off Supabase auth).

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

class FakeAuthNotifier extends AuthNotifier {
  final String? fakeTenantId;
  final List<String> fakeRoles;
  final String? fakeUserId;

  /// The leaf school the signed-in user is bound to, when a test needs one.
  final String? fakeOrganizationId;

  /// Feeds `tenantClockProvider`. Every school-day calculation is derived from
  /// the tenant's IANA zone (never the device zone), so a signed-in screen test
  /// must supply one; the default is a real African school zone so a UTC test
  /// machine cannot accidentally agree with the device clock.
  final String? fakeTenantTimezone;

  FakeAuthNotifier({
    this.fakeTenantId = 'tenant-1',
    this.fakeRoles = const ['nurse'],
    this.fakeUserId,
    this.fakeOrganizationId,
    this.fakeTenantTimezone = 'Africa/Nairobi',
  });

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: fakeRoles,
        tenantId: fakeTenantId,
        organizationId: fakeOrganizationId,
        tenantTimezone: fakeTenantTimezone,
        user: fakeUserId == null
            ? null
            : User(
                id: fakeUserId!,
                appMetadata: const {},
                userMetadata: const {},
                aud: 'authenticated',
                createdAt: '2026-01-01T00:00:00Z',
              ),
      );
}
