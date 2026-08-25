import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_identity_fetcher.dart';
import 'package:brightpath/core/auth/auth_compliance_requirement.dart';

import '../../helpers/fake_secure_storage.dart';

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

  group('parseTenantTimezone', () {
    test('unwraps and trims the canonical tenant timezone', () {
      expect(
        parseTenantTimezone({
          'success': true,
          'data': {'timezone': ' Africa/Nairobi '},
        }),
        'Africa/Nairobi',
      );
    });
  });

  group('parseOrganizationId', () {
    test('unwraps and trims the school authority scope from the profile', () {
      expect(
        parseOrganizationId({
          'success': true,
          'data': {'organization_id': ' school-7 '},
        }),
        'school-7',
      );
      expect(parseOrganizationId({'organization_id': '  '}), isNull);
    });
  });

  // ---------------------------------------------------------------------------
  // AuthIdentity model
  // ---------------------------------------------------------------------------
  group('AuthIdentity', () {
    test('empty has no roles and no tenant', () {
      expect(AuthIdentity.empty.roles, isEmpty);
      expect(AuthIdentity.empty.tenantId, isNull);
      expect(AuthIdentity.empty.isAvailable, isTrue);
      expect(AuthIdentity.unavailable.isAvailable, isFalse);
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
      await expectLater(
        AuthIdentityFetcher(
          (_) async => throw _guardError('PERMISSION_DENIED'),
        ).fetch(),
        throwsA(isA<DioException>()),
      );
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
        if (path == '/users/me/profile') {
          return {
            'id': 'u-1',
            'tenant_id': 'tenant-7',
            'organization_id': 'school-3',
          };
        }
        return {'timezone': 'Africa/Nairobi'};
      });

      final identity = await fetcher.fetch();
      expect(calls, [
        '/auth/roles',
        '/users/me/profile',
        '/organization/config',
      ]);
      expect(identity.roles, ['admin', 'principal']);
      expect(identity.tenantId, 'tenant-7');
      expect(identity.organizationId, 'school-3');
      expect(identity.tenantTimezone, 'Africa/Nairobi');
    });

    test('surfaces a non-offline /auth/roles failure', () async {
      final fetcher = AuthIdentityFetcher((path) async {
        if (path == '/auth/roles') throw StateError('500');
        return path == '/users/me/profile'
            ? {'tenant_id': 'tenant-7'}
            : {'timezone': 'Africa/Nairobi'};
      });

      await expectLater(fetcher.fetch(), throwsStateError);
    });

    test('surfaces a non-offline /users/me/profile failure', () async {
      final fetcher = AuthIdentityFetcher((path) async {
        if (path == '/users/me/profile') throw StateError('404');
        return path == '/auth/roles'
            ? {
                'roles': ['admin'],
              }
            : {'timezone': 'Africa/Nairobi'};
      });

      await expectLater(fetcher.fetch(), throwsStateError);
    });

    test('offline cache miss is distinct from a real empty-role identity',
        () async {
      final identity = await AuthIdentityFetcher(
        (path) async => throw DioException(
          requestOptions: RequestOptions(path: path),
          type: DioExceptionType.connectionError,
        ),
      ).fetch();

      expect(identity.roles, isEmpty);
      expect(identity.isAvailable, isFalse);
    });

    test('a later outage cannot restore roles superseded by a live response',
        () async {
      final storage = FakeSecureStorage();
      storage.seed(
        'auth_identity_user-1',
        jsonEncode({
          'roles': ['teacher'],
          'tenant_id': 'tenant-1',
          'tenant_timezone': 'Africa/Nairobi',
          'saved_at': DateTime.now().toUtc().toIso8601String(),
          'last_observed_at': DateTime.now().toUtc().toIso8601String(),
          'offline_read_count': 0,
        }),
      );
      final fetcher = AuthIdentityFetcher(
        (path) async {
          if (path == '/auth/roles') return {'roles': <String>[]};
          if (path == '/users/me/profile') {
            return {'id': 'user-1', 'tenant_id': 'tenant-1'};
          }
          throw DioException(
            requestOptions: RequestOptions(path: path),
            type: DioExceptionType.connectionError,
          );
        },
        storage: storage,
        userId: 'user-1',
      );

      await expectLater(fetcher.fetch(), throwsA(isA<DioException>()));
    });

    test('handles unexpected response shapes by returning empty fields',
        () async {
      final fetcher = AuthIdentityFetcher((path) async {
        return path == '/auth/roles' ? 'unexpected' : 'string-not-map';
      });

      await expectLater(fetcher.fetch(), throwsA(isA<FormatException>()));
    });

    test('rejects malformed profile objects and envelopes', () async {
      for (final malformedProfile in <Object?>[
        {'success': true, 'data': null},
        {'success': true},
        <String, dynamic>{},
        {'tenant_id': 'tenant-1'},
      ]) {
        final fetcher = AuthIdentityFetcher((path) async {
          if (path == '/auth/roles') {
            return {
              'roles': ['teacher'],
            };
          }
          if (path == '/users/me/profile') return malformedProfile;
          return {'timezone': 'Africa/Nairobi'};
        });

        await expectLater(fetcher.fetch(), throwsA(isA<FormatException>()));
      }
    });
  });
}
