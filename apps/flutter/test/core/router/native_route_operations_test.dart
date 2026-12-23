import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/capabilities/capability_admission.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/router/app_router_redirect.dart';
import 'package:flutter_test/flutter_test.dart';

const _principal = CapabilityPrincipal(userId: 'user-1', tenantId: 'tenant-1');
const _context = CapabilityContext(
  principal: _principal,
  nowMs: 1000,
  maxAgeMs: 100,
);

CapabilityProjection _projection(Iterable<String> ids, {int fetched = 1000}) =>
    CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: ids,
      complete: true,
      principal: _principal,
      fetchedAtMs: fetched,
    );

void main() {
  test('message detail has its own entry read; new stays the static rule', () {
    expect(
      capabilityRuleFor('/messages/conversation-1')!.firstBackendBindings,
      ['GET /api/v1/messages'],
    );
    expect(
      capabilityRuleFor('/messages/new')!.firstBackendBindings,
      ['GET /api/v1/conversations/available-teachers'],
    );
    expect(
      capabilityRuleFor('/messages')!.firstBackendBindings,
      ['GET /api/v1/messages/conversations'],
    );
    expect(capabilityRuleFor('/messages/')!.routePrefix, '/messages');
    expect(capabilityRuleFor('/messages-other'), isNull);
  });

  test('published timetable operation opens without a role label', () {
    expect(
      capabilityRuleFor('/timetable')!.operationId,
      'BP-TIMETABLE-VIEW-001',
    );
    expect(
      capabilityRedirect(
        Uri.parse('/timetable?day=1'),
        _projection(['BP-TIMETABLE-VIEW-001']),
        _context,
      ),
      isNull,
    );
  });

  test('authentication redirect never decides business admission by role', () {
    for (final roles in <List<String>>[
      [],
      ['parent'],
      ['principal'],
      ['class_teacher'],
      ['unknown'],
    ]) {
      final auth = AuthState(status: AuthStatus.authenticated, roles: roles);
      for (final path in [
        '/attendance',
        '/attendance/mark',
        '/grades/entry',
        '/payments',
        '/clinic/visits',
        '/security/log',
        '/transport/trips',
      ]) {
        expect(
          redirectForAuthState(auth, path),
          isNull,
          reason: '$roles must defer $path to operation admission',
        );
      }
    }
  });

  for (final rule in nativeCapabilityRules) {
    final path = rule.routePrefix;
    test('$path refuses absent, unavailable and stale projection', () {
      for (final projection in [
        _projection([]),
        const CapabilityProjection.unavailable('fixture-unavailable'),
        _projection(
          [if (rule.operationId != null) rule.operationId!],
          fetched: 1,
        ),
      ]) {
        final redirect =
            capabilityRedirect(Uri.parse(path), projection, _context);
        expect(Uri.parse(redirect!).path, capabilityUnavailableRoute);
        expect(Uri.parse(redirect).queryParameters['from'], path);
      }
    });
    test('$path opens only its bound admitted operation', () {
      final id = rule.operationId;
      final projection = _projection([if (id != null) id, 'admin', path]);
      expect(isRouteAdmitted(path, projection, _context), id != null);
      if (id != null) {
        expect(
          capabilityRedirect(Uri.parse(path), projection, _context),
          isNull,
        );
      } else {
        // No published binding means even an admitted role/path cannot open it.
        expect(
          capabilityRedirect(Uri.parse(path), projection, _context),
          isNotNull,
        );
      }
    });
  }
}
