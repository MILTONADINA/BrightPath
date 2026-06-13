/// Extended coverage for AuthState / AuthStatus.
///
/// The existing auth_service_test.dart covers default state, copyWith
/// transitions, and enum count.  This file covers additional
/// behaviours: role manipulation, equality edge-cases, and status semantics.
library;
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;
import 'package:brightpath/core/auth/auth_service.dart';

const _user = User(
  id: 'user-1',
  appMetadata: {},
  userMetadata: {},
  aud: 'authenticated',
  createdAt: '2026-01-01T00:00:00Z',
);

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

  // R7-04 regression: clearUser / clearTenant must override the
  // `field ?? this.field` no-op so logout can null out the previous identity.
  group('AuthState.copyWith — clear flags (R7-04)', () {
    test('clearUser: true forces user to null even when one is set', () {
      final signedIn = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        user: _user,
        tenantId: 'tenant-1',
      );
      expect(signedIn.user, isNotNull);

      final cleared = signedIn.copyWith(clearUser: true);
      expect(cleared.user, isNull);
      // sibling fields untouched by clearUser alone
      expect(cleared.tenantId, 'tenant-1');
    });

    test('clearTenant: true forces tenantId to null even when one is set', () {
      final signedIn = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        user: _user,
        tenantId: 'tenant-1',
      );
      final cleared = signedIn.copyWith(clearTenant: true);
      expect(cleared.tenantId, isNull);
      expect(cleared.user, isNotNull);
    });

    test('clear flags default false — copyWith stays a pure override', () {
      final signedIn = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        user: _user,
        tenantId: 'tenant-1',
      );
      final updated = signedIn.copyWith(roles: ['nurse']);
      expect(updated.user, isNotNull);
      expect(updated.tenantId, 'tenant-1');
    });

    test('signedOut() nulls user + tenantId — F-008 sync fence holds', () {
      final signedIn = const AuthState().copyWith(
        status: AuthStatus.authenticated,
        user: _user,
        tenantId: 'tenant-1',
        roles: ['admin'],
      );

      final out = signedIn.signedOut();

      expect(out.status, AuthStatus.unauthenticated);
      expect(
        out.user,
        isNull,
        reason: 'sync_service fences on user?.id == null when signed out',
      );
      expect(out.tenantId, isNull);
      expect(out.roles, isEmpty);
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
