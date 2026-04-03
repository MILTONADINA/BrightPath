import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';

void main() {
  group('AuthState', () {
    test('default state has unknown status and empty roles', () {
      const state = AuthState();

      expect(state.status, AuthStatus.unknown);
      expect(state.user, isNull);
      expect(state.tenantId, isNull);
      expect(state.roles, isEmpty);
    });

    test('copyWith transitions from unknown to authenticated', () {
      const initial = AuthState();

      final authenticated = initial.copyWith(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-123',
        roles: ['teacher'],
      );

      expect(authenticated.status, AuthStatus.authenticated);
      expect(authenticated.tenantId, 'tenant-123');
      expect(authenticated.roles, ['teacher']);
    });

    test('copyWith transitions from authenticated to unauthenticated', () {
      final authenticated = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-123',
        roles: ['admin', 'teacher'],
      );

      final unauthenticated = authenticated.copyWith(
        status: AuthStatus.unauthenticated,
        roles: [],
      );

      expect(unauthenticated.status, AuthStatus.unauthenticated);
      // tenantId is preserved since copyWith only overrides provided fields
      expect(unauthenticated.tenantId, 'tenant-123');
      expect(unauthenticated.roles, isEmpty);
    });

    test('copyWith preserves unchanged fields', () {
      final state = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-abc',
        roles: ['parent'],
      );

      final updated = state.copyWith(roles: ['parent', 'guardian']);

      expect(updated.status, AuthStatus.authenticated);
      expect(updated.tenantId, 'tenant-abc');
      expect(updated.roles, ['parent', 'guardian']);
    });

    test('AuthStatus enum has exactly three values', () {
      expect(AuthStatus.values.length, 3);
      expect(AuthStatus.values, contains(AuthStatus.unknown));
      expect(AuthStatus.values, contains(AuthStatus.authenticated));
      expect(AuthStatus.values, contains(AuthStatus.unauthenticated));
    });
  });
}
