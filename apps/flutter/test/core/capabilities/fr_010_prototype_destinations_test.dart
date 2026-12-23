// FR-010 (BP-UX-WORKFLOW-SURFACE-001, AC BP-UX-WORKFLOW-SURFACE-AC-001):
// native daily operations appear only when their atomic operation is
// admitted; the finance-payment, health and security prototype screens stay
// unreachable by navigation and deep link, and no role label enables them.
import 'package:brightpath/core/capabilities/capability_admission.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_home_gate.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_projection_source.dart';
import 'package:brightpath/core/auth/home_role.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

const _me =
    CapabilityPrincipal(userId: 'u1', tenantId: 't1', organizationId: 's1');
const _ctx = CapabilityContext(principal: _me, nowMs: 5000, maxAgeMs: 60000);

/// A projection that "admits" every label a careless client might map to:
/// role names, module names, route paths and route-inventory ids.
final _everything = CapabilityProjection.fetched(
  releaseState: CapabilityReleaseState.admitted,
  reasonCode: 'admitted',
  admittedOperationIds: {
    'admin',
    'principal',
    'nurse',
    'security',
    'teacher',
    'parent',
    'finance_payment',
    'health',
    'hr',
    'lms',
    'boarding',
    'tertiary_tvet',
    '/clinic',
    '/security',
    '/payments',
    '/attendance',
    'backend:POST /api/v1/clinic-visits',
    'backend:POST /api/v1/security-ops/incidents',
  },
  complete: true,
  principal: _me,
  fetchedAtMs: 5000,
);

const _prototypeDeepLinks = [
  '/payments/fees/current',
  '/payments/initiate',
  '/payments/pending',
  '/payments/result',
  '/clinic/visits',
  '/clinic/visit/new',
  '/security/round/new',
  '/security/incident/new',
  '/security/log',
];

void main() {
  test('prototype families are tagged with their feature-41 module', () {
    final modules = {
      for (final r in nativeCapabilityRules)
        if (r.prototypeModule != null) r.routePrefix: r.prototypeModule,
    };
    expect(modules, {
      '/payments': 'finance_payment',
      '/clinic': 'health',
      '/security': 'security',
    });
  });

  test('no production rule carries a guessed catalogue operation id', () {
    // Only the traced timetable read and the stored-grant attendance class
    // list (feature 31 FR-040) have a published projection binding.
    // '/attendance' entry: the screen is admitted on the capability its first
    // read requires. Ledger BM-114; review
    // merge-receipts/verifier-class-names-b1381a0371.json; supervisor ruling
    // 2026-12-23, owner confirms before main.
    // Pin the effective rules, not just a fixture or a copied constant.
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final effective = container.read(nativeCapabilityRulesProvider);
    expect(
      {
        for (final r in effective)
          if (r.operationId != null) r.routePrefix: r.operationId,
      },
      {
        '/timetable': 'BP-TIMETABLE-VIEW-001',
        '/attendance': 'BP-ATTENDANCE-COMMIT-001',
      },
    );
  });

  test('every prototype deep link is redirected to the explanation', () {
    for (final link in _prototypeDeepLinks) {
      final target = capabilityRedirect(Uri.parse(link), _everything, _ctx);
      expect(Uri.parse(target!).path, capabilityUnavailableRoute, reason: link);
    }
  });

  test('daily operations are absent until their own operation is admitted', () {
    for (final route in [
      '/attendance',
      '/attendance/mark',
      '/grades',
      '/grades/entry',
      '/messages',
      '/messages/new',
      '/timetable',
      '/approvals',
    ]) {
      expect(isRouteAdmitted(route, _everything, _ctx), isFalse, reason: route);
    }
  });

  test('a prototype route appears only when the projection admits its op', () {
    const rules = [
      CapabilityRouteRule(
        routePrefix: '/clinic',
        operationId: 'CLINIC_VISIT_RECORD',
        prototypeModule: 'health',
      ),
    ];
    expect(
      isRouteAdmitted('/clinic/visits', _everything, _ctx, rules: rules),
      isFalse,
    );
    final admitted = CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: {'CLINIC_VISIT_RECORD'},
      complete: true,
      principal: _me,
      fetchedAtMs: 5000,
    );
    expect(
      isRouteAdmitted('/clinic/visits', admitted, _ctx, rules: rules),
      isTrue,
    );
  });

  test('nurse and security role labels do not open prototype dashboards', () {
    expect(primaryHomeRole(['nurse']), HomeRole.nurse);
    expect(
      homeNeedsNeutralLanding(HomeRole.nurse, _everything, _ctx),
      isTrue,
    );
    expect(
      homeNeedsNeutralLanding(HomeRole.security, _everything, _ctx),
      isTrue,
    );
    expect(
      homeNeedsNeutralLanding(HomeRole.teacher, _everything, _ctx),
      isTrue,
    );
    const rules = [
      CapabilityRouteRule(
        routePrefix: '/clinic',
        operationId: 'CLINIC_VISIT_RECORD',
        prototypeModule: 'health',
      ),
    ];
    final admitted = CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: {'CLINIC_VISIT_RECORD'},
      complete: true,
      principal: _me,
      fetchedAtMs: 5000,
    );
    expect(
      homeNeedsNeutralLanding(HomeRole.nurse, admitted, _ctx, rules: rules),
      isTrue,
    );
  });

  test('default sources admit nothing', () async {
    for (final source in const <CapabilityProjectionSource>[
      MobileApiCapabilityProjectionSource(),
      DenyAllCapabilityProjectionSource(),
    ]) {
      final p = await source.load(_me);
      expect(p.admittedOperationIds, isEmpty);
      expect(p.usability(_ctx), isNot(CapabilityUsability.usable));
      expect(
        capabilityRedirect(Uri.parse('/clinic/visits'), p, _ctx),
        isNotNull,
      );
    }
  });
}
