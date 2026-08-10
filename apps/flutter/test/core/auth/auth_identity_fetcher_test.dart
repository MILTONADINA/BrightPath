import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_identity_fetcher.dart';
import 'package:brightpath/core/auth/auth_compliance_requirement.dart';

DioException _guardError(String code) => DioException(
      requestOptions: RequestOptions(path: '/auth/roles'),
      response: Response<dynamic>(
        requestOptions: RequestOptions(path: '/auth/roles'),
        statusCode: 403,
        data: {
          'error': {'code': code},
        },
      ),
      type: DioExceptionType.badResponse,
    );

void main() {
  // ---------------------------------------------------------------------------
  // parseRoles — pure helper
  // ---------------------------------------------------------------------------
  group('parseRoles', () {
    test('extracts roles from canonical { roles: [...] } shape', () {
      final result = parseRoles({
        'roles': ['admin', 'teacher'],
      });
      expect(result, ['admin', 'teacher']);
    });

    test('coerces non-string role values to strings', () {
      final result = parseRoles({
        'roles': [42, true, 'principal'],
      });
      expect(result, ['42', 'true', 'principal']);
    });

    test('returns empty list when payload is not a map', () {
      expect(parseRoles(null), isEmpty);
      expect(parseRoles('admin'), isEmpty);
      expect(parseRoles(42), isEmpty);
      expect(parseRoles(['admin']), isEmpty);
    });

    test('returns empty list when roles key is missing or wrong type', () {
      expect(parseRoles(<String, dynamic>{}), isEmpty);
      expect(parseRoles({'roles': null}), isEmpty);
      expect(parseRoles({'roles': 'admin'}), isEmpty);
      expect(parseRoles({'roles': 42}), isEmpty);
    });

    test('returns empty list for empty roles array', () {
      expect(parseRoles({'roles': <String>[]}), isEmpty);
    });

    test('unwraps the backend {success,data,meta} envelope (regression)', () {
      // The global ResponseInterceptor wraps /auth/roles; before the fix this
      // read top-level ['roles'] and resolved EVERY user to zero roles.
      final result = parseRoles({
        'success': true,
        'data': {
          'roles': ['teacher', 'nurse'],
        },
        'meta': {'timestamp': '2026-06-12T00:00:00Z'},
      });
      expect(result, ['teacher', 'nurse']);
    });
  });

  // ---------------------------------------------------------------------------
  // parseTenantId — pure helper
  // ---------------------------------------------------------------------------
  group('parseTenantId', () {
    test('extracts string tenant_id from profile', () {
      expect(
        parseTenantId({'id': 'u-1', 'tenant_id': 'tenant-42'}),
        'tenant-42',
      );
    });

    test('coerces numeric tenant_id to string', () {
      expect(parseTenantId({'tenant_id': 42}), '42');
    });

    test('returns null when payload is not a map', () {
      expect(parseTenantId(null), isNull);
      expect(parseTenantId('tenant-1'), isNull);
      expect(parseTenantId(42), isNull);
    });

    test('returns null when tenant_id is missing', () {
      expect(parseTenantId(<String, dynamic>{}), isNull);
      expect(parseTenantId({'id': 'u-1'}), isNull);
    });

    test('returns null when tenant_id is null', () {
      expect(parseTenantId({'tenant_id': null}), isNull);
    });

    test('unwraps the backend {success,data,meta} envelope (regression)', () {
      expect(
        parseTenantId({
          'success': true,
          'data': {'id': 'u-1', 'tenant_id': 'tenant-42'},
          'meta': {'timestamp': '2026-06-12T00:00:00Z'},
        }),
        'tenant-42',
      );
    });
  });

  // ---------------------------------------------------------------------------
  // AuthIdentity model
  // ---------------------------------------------------------------------------
  group('AuthIdentity', () {
    test('empty has no roles and no tenant', () {
      expect(AuthIdentity.empty.roles, isEmpty);
      expect(AuthIdentity.empty.tenantId, isNull);
    });

    test('constructor preserves roles and tenant', () {
      const id = AuthIdentity(roles: ['admin'], tenantId: 't-1');
      expect(id.roles, ['admin']);
      expect(id.tenantId, 't-1');
    });
  });

  // ---------------------------------------------------------------------------
  // AuthIdentityFetcher.fetch
  // ---------------------------------------------------------------------------
  group('AuthIdentityFetcher.fetch', () {
    test('surfaces forced-password guard instead of empty authentication',
        () async {
      final identity = await AuthIdentityFetcher(
        (_) async => throw _guardError('FORCE_PASSWORD_CHANGE'),
      ).fetch();

      expect(
        identity.complianceRequirement,
        AuthComplianceRequirement.passwordChange,
      );
    });

    test('surfaces mandatory-MFA guard instead of empty authentication',
        () async {
      final identity = await AuthIdentityFetcher(
        (_) async => throw _guardError('MFA_REQUIRED'),
      ).fetch();

      expect(identity.complianceRequirement, AuthComplianceRequirement.mfa);
    });

    test('does not turn an unrelated authorization failure into compliance',
        () async {
      final identity = await AuthIdentityFetcher(
        (_) async => throw _guardError('PERMISSION_DENIED'),
      ).fetch();

      expect(
        identity.complianceRequirement,
        AuthComplianceRequirement.none,
      );
      expect(identity.roles, isEmpty);
    });

    test('hits both endpoints and combines the results', () async {
      final calls = <String>[];
      final fetcher = AuthIdentityFetcher((path) async {
        calls.add(path);
        if (path == '/auth/roles') {
          return {
            'roles': ['admin', 'principal'],
          };
        }
        return {'id': 'u-1', 'tenant_id': 'tenant-7'};
      });

      final identity = await fetcher.fetch();
      expect(calls, ['/auth/roles', '/users/me/profile']);
      expect(identity.roles, ['admin', 'principal']);
      expect(identity.tenantId, 'tenant-7');
    });

    test('returns empty identity when /auth/roles throws', () async {
      final fetcher = AuthIdentityFetcher((path) async {
        if (path == '/auth/roles') throw StateError('500');
        return {'tenant_id': 'tenant-7'};
      });

      final identity = await fetcher.fetch();
      expect(identity.roles, isEmpty);
      expect(identity.tenantId, isNull);
    });

    test('returns empty identity when /users/me/profile throws', () async {
      final fetcher = AuthIdentityFetcher((path) async {
        if (path == '/users/me/profile') throw StateError('404');
        return {
          'roles': ['admin'],
        };
      });

      final identity = await fetcher.fetch();
      // The caller stays empty so the Notifier doesn't write a partial
      // {roles: [...], tenant: null} state that could confuse routing.
      expect(identity.roles, isEmpty);
      expect(identity.tenantId, isNull);
    });

    test('handles unexpected response shapes by returning empty fields',
        () async {
      final fetcher = AuthIdentityFetcher((path) async {
        return path == '/auth/roles' ? 'unexpected' : 'string-not-map';
      });

      final identity = await fetcher.fetch();
      expect(identity.roles, isEmpty);
      expect(identity.tenantId, isNull);
    });
  });
}
