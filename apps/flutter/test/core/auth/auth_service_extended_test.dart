/// Extended coverage for AuthState / AuthStatus.
///
/// The existing auth_service_test.dart covers default state, copyWith
/// transitions, and enum count.  This file covers additional
/// behaviours: role manipulation, equality edge-cases, and status semantics.
library;
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';

void main() {
  group('AuthStatus semantics', () {
    test('unknown is the initial / loading state', () {
      const state = AuthState();
      expect(state.status, AuthStatus.unknown);
    });

    test('authenticated and unauthenticated are distinct values', () {
      expect(AuthStatus.authenticated, isNot(AuthStatus.unauthenticated));
    });

    test('all three enum values are accessible by name', () {
      expect(AuthStatus.unknown.name, 'unknown');
      expect(AuthStatus.authenticated.name, 'authenticated');
      expect(AuthStatus.unauthenticated.name, 'unauthenticated');
    });
  });

  group('AuthState default values', () {
    test('roles list is empty by default', () {
      const state = AuthState();
      expect(state.roles, isEmpty);
      expect(state.roles, isA<List<String>>());
    });

    test('tenantId is null by default', () {
      const state = AuthState();
      expect(state.tenantId, isNull);
    });

    test('user is null by default', () {
      const state = AuthState();
      expect(state.user, isNull);
    });
  });

  group('AuthState.copyWith — role updates', () {
    test('copyWith adds multiple roles at once', () {
      const state = AuthState();
      final updated = state.copyWith(
        status: AuthStatus.authenticated,
        roles: ['admin', 'teacher', 'parent'],
      );
      expect(updated.roles.length, 3);
      expect(updated.roles, containsAll(['admin', 'teacher', 'parent']));
    });

    test('copyWith replaces entire roles list', () {
      final state = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        roles: ['admin'],
      );
      final updated = state.copyWith(roles: ['teacher']);
      expect(updated.roles, ['teacher']);
      expect(updated.roles, isNot(contains('admin')));
    });

    test('copyWith clears roles on logout', () {
      final authenticated = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        roles: ['admin'],
        tenantId: 'tenant-1',
      );
      final loggedOut = authenticated.copyWith(
        status: AuthStatus.unauthenticated,
        roles: [],
      );
      expect(loggedOut.roles, isEmpty);
    });
  });

  group('AuthState.copyWith — tenant', () {
    test('copyWith preserves tenantId when not provided', () {
      final state = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-xyz',
      );
      final updated = state.copyWith(roles: ['teacher']);
      expect(updated.tenantId, 'tenant-xyz');
    });

    test('copyWith can update tenantId', () {
      const state = AuthState();
      final updated = state.copyWith(tenantId: 'new-tenant');
      expect(updated.tenantId, 'new-tenant');
    });
  });

  group('AuthState.copyWith — status progression', () {
    test('unknown → authenticated → unauthenticated transition', () {
      var state = const AuthState();
      expect(state.status, AuthStatus.unknown);

      state = state.copyWith(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-1',
        roles: ['student'],
      );
      expect(state.status, AuthStatus.authenticated);

      state = state.copyWith(
        status: AuthStatus.unauthenticated,
        roles: [],
      );
      expect(state.status, AuthStatus.unauthenticated);
    });

    test('copyWith does not change status when not specified', () {
      final state = const AuthState().copyWith(
        status: AuthStatus.authenticated,
      );
      final updated = state.copyWith(tenantId: 'tenant-2');
      expect(updated.status, AuthStatus.authenticated);
    });
  });

  group('AuthState role membership checks', () {
    test('roles list contains expected roles after copyWith', () {
      final state = const AuthState().copyWith(
        roles: ['admin', 'finance'],
      );
      expect(state.roles.contains('admin'), isTrue);
      expect(state.roles.contains('finance'), isTrue);
      expect(state.roles.contains('teacher'), isFalse);
    });

    test('empty roles list has length zero', () {
      const state = AuthState(roles: []);
      expect(state.roles.length, 0);
    });

    test('roles list can hold a single role', () {
      const state = AuthState(roles: ['parent']);
      expect(state.roles.length, 1);
      expect(state.roles.first, 'parent');
    });
  });
}
