// FR-009 (BP-UX-SURFACE-AUTHORITY-001, AC BP-UX-SURFACE-AUTHORITY-AC-001):
// navigation is the projection of admitted operations only; route tables,
// role labels and screen existence never make a destination discoverable,
// and direct URL / deep link / cached location fail closed.
import 'package:brightpath/core/capabilities/capability_admission.dart';
import 'package:brightpath/core/capabilities/capability_app_shell.dart';
import 'package:brightpath/core/capabilities/capability_destination_rules.dart';
import 'package:brightpath/core/capabilities/capability_projection.dart';
import 'package:brightpath/core/capabilities/capability_providers.dart';
import 'package:brightpath/core/capabilities/capability_projection_source.dart';
import 'package:brightpath/core/responsive/desktop_shell_destinations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

const _me =
    CapabilityPrincipal(userId: 'u1', tenantId: 't1', organizationId: 's1');
const _now = 1000000;
const _ctx = CapabilityContext(principal: _me, nowMs: _now, maxAgeMs: 60000);

const _rules = <CapabilityRouteRule>[
  CapabilityRouteRule(routePrefix: '/attendance/mark', operationId: 'OP_MARK'),
  CapabilityRouteRule(routePrefix: '/attendance', operationId: 'OP_VIEW'),
  CapabilityRouteRule(routePrefix: '/grades', operationId: 'OP_GRADES'),
  CapabilityRouteRule(routePrefix: '/messages', operationId: 'OP_MSG'),
  CapabilityRouteRule(routePrefix: '/timetable', operationId: null),
];

CapabilityProjection _admitting(Set<String> ids, {int fetchedAt = _now}) =>
    CapabilityProjection.fetched(
      releaseState: CapabilityReleaseState.admitted,
      reasonCode: 'admitted',
      admittedOperationIds: ids,
      complete: true,
      principal: _me,
      fetchedAtMs: fetchedAt,
    );

List<String> _routes(CapabilityProjection p, [CapabilityContext c = _ctx]) =>
    admittedDestinations<AppDestination>(
      appDestinations,
      p,
      c,
      routeOf: (d) => d.route,
      rules: _rules,
    ).map((d) => d.route).toList();

void main() {
  group('admittedDestinations', () {
    test('only admitted operations appear; Home is the ungated landing', () {
      expect(
        _routes(_admitting({'OP_VIEW', 'OP_MSG'})),
        ['/home', '/attendance', '/messages'],
      );
    });

    test('a null operation id is never admitted, whatever is listed', () {
      expect(
        _routes(_admitting({'OP_VIEW', 'null', ''})).contains('/timetable'),
        isFalse,
      );
    });

    test('a route with no rule is absent (default deny)', () {
      final filtered = admittedDestinations<String>(
        ['/home', '/hr/payroll', '/lms/course'],
        _admitting({'OP_VIEW'}),
        _ctx,
        routeOf: (r) => r,
        rules: _rules,
      );
      expect(filtered, ['/home']);
    });

    test('two operations of one family are gated independently', () {
      final p = _admitting({'OP_VIEW'});
      expect(isRouteAdmitted('/attendance', p, _ctx, rules: _rules), isTrue);
      expect(
        isRouteAdmitted('/attendance/mark', p, _ctx, rules: _rules),
        isFalse,
      );
    });

    test('stale, other-principal and incomplete projections admit nothing', () {
      final stale = _admitting({'OP_VIEW'}, fetchedAt: _now - 60001);
      expect(_routes(stale), ['/home']);
      const other = CapabilityContext(
        principal: CapabilityPrincipal(userId: 'u2', tenantId: 't1'),
        nowMs: _now,
        maxAgeMs: 60000,
      );
      expect(_routes(_admitting({'OP_VIEW'}), other), ['/home']);
      final incomplete = CapabilityProjection.fetched(
        releaseState: CapabilityReleaseState.admitted,
        reasonCode: 'admitted',
        admittedOperationIds: {'OP_VIEW'},
        complete: false,
        principal: _me,
        fetchedAtMs: _now,
      );
      expect(_routes(incomplete), ['/home']);
    });
  });

  group('capabilityRedirect (direct URL, deep link, cached location)', () {
    test('an unadmitted deep link goes to the explanation with its origin', () {
      final target = capabilityRedirect(
        Uri.parse('/attendance/mark?classId=c1'),
        _admitting({'OP_VIEW'}),
        _ctx,
        rules: _rules,
      );
      final uri = Uri.parse(target!);
      expect(uri.path, capabilityUnavailableRoute);
      expect(uri.queryParameters['from'], '/attendance/mark?classId=c1');
      expect(uri.queryParameters['reason'], 'not_admitted');
    });

    test('an admitted route stays; the explanation resumes it once admitted',
        () {
      final p = _admitting({'OP_MARK'});
      expect(
        capabilityRedirect(
          Uri.parse('/attendance/mark'),
          p,
          _ctx,
          rules: _rules,
        ),
        isNull,
      );
      final waiting = Uri(
        path: capabilityUnavailableRoute,
        queryParameters: {
          'from': '/attendance/mark',
        },
      );
      expect(
        capabilityRedirect(waiting, p, _ctx, rules: _rules),
        '/attendance/mark',
      );
      expect(
        capabilityRedirect(waiting, _admitting({}), _ctx, rules: _rules),
        isNull,
      );
    });

    test('the explanation never resumes to an external or looping target', () {
      for (final from in [
        'https://evil.example/x',
        '//evil.example/x',
        capabilityUnavailableRoute,
      ]) {
        final u = Uri(
          path: capabilityUnavailableRoute,
          queryParameters: {'from': from},
        );
        expect(
          capabilityRedirect(u, _admitting({'OP_VIEW'}), _ctx, rules: _rules),
          isNull,
        );
      }
    });

    test('a loading projection reports loading, not a per-operation denial',
        () {
      final target = capabilityRedirect(
        Uri.parse('/grades'),
        const CapabilityProjection.unavailable(CapabilityReasonCodes.loading),
        _ctx,
        rules: _rules,
      );
      expect(
        Uri.parse(target!).queryParameters['reason'],
        CapabilityReasonCodes.loading,
      );
    });
  });

  testWidgets('deny-by-default shell shows no navigation and a text notice',
      (tester) async {
    final router = GoRouter(
      initialLocation: '/home',
      routes: [
        ShellRoute(
          builder: (_, __, child) => CapabilityAppShell(child: child),
          routes: [
            GoRoute(path: '/home', builder: (_, __) => const Text('HOME')),
          ],
        ),
      ],
    );
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          // Keep the real auth notifier (Supabase) out of a widget test.
          capabilityPrincipalProvider.overrideWithValue(_me),
          capabilityProjectionSourceProvider
              .overrideWithValue(const DenyAllCapabilityProjectionSource()),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('HOME'), findsOneWidget);
    expect(find.byType(NavigationBar), findsNothing);
    expect(find.byType(NavigationRail), findsNothing);
    expect(find.textContaining('Only Home is shown'), findsOneWidget);
  });
}
