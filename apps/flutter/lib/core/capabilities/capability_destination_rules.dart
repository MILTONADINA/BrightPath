/// Native route families and the atomic catalogue operation each requires
/// (feature 41 FR-009, FR-010).
///
/// A rule with a null [CapabilityRouteRule.operationId] is NEVER admitted:
/// the owner-decided release `catalogue_operation_id` values (LB-09, ADR-007)
/// do not exist yet, and guessing one would be inventing authority. When the
/// signed catalogue publishes an id, the integrator binds it via the provider; the
/// destination then appears only while the live projection admits that id.
///
/// [prototypeModule] marks the existing prototype screens (finance-payment,
/// health, security) that must stay unreachable, including by deep link,
/// unless the projection itself admits their operation. No role label is an
/// input anywhere in this file.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Profile binding seam; no catalogue authority is supplied by default.
final nativeCapabilityRulesProvider = Provider<List<CapabilityRouteRule>>(
  (ref) => nativeCapabilityRules,
);

class CapabilityRouteRule {
  /// Route prefix; matches the path itself and its children.
  final String routePrefix;

  /// Catalogue operation id; null means "not yet published: never admitted".
  final String? operationId;

  /// Feature-41 prototype module this route belongs to, if any.
  final String? prototypeModule;

  const CapabilityRouteRule({
    required this.routePrefix,
    required this.operationId,
    this.prototypeModule,
  });

  bool matches(String path) =>
      path == routePrefix || path.startsWith('$routePrefix/');
}

/// Routes that need no operation: sign-in, account ceremonies and the landing
/// page and the not-available explanation itself.
const capabilityUngatedRoutes = <String>{
  '/login',
  '/home',
  capabilityUnavailableRoute,
};

/// Prefixes of account/identity ceremonies handled by the auth redirect.
const capabilityUngatedPrefixes = <String>['/account/'];

/// The fail-closed explanation route (outside the navigation shell).
const capabilityUnavailableRoute = '/capability-unavailable';

/// Production native rules. Longer prefixes are matched first, so
/// `/attendance/mark` (marking) is gated separately from `/attendance`
/// (viewing): two operations on one screen family are independent.
const nativeCapabilityRules = <CapabilityRouteRule>[
  // Daily operations (FR-010). Ids pending LB-09.
  CapabilityRouteRule(routePrefix: '/attendance/mark', operationId: null),
  CapabilityRouteRule(routePrefix: '/attendance', operationId: null),
  CapabilityRouteRule(routePrefix: '/grades/entry', operationId: null),
  CapabilityRouteRule(routePrefix: '/grades', operationId: null),
  CapabilityRouteRule(routePrefix: '/messages/new', operationId: null),
  CapabilityRouteRule(routePrefix: '/messages', operationId: null),
  CapabilityRouteRule(routePrefix: '/timetable', operationId: null),
  CapabilityRouteRule(routePrefix: '/approvals', operationId: null),
  // Prototype modules: unavailable at every boundary unless admitted.
  CapabilityRouteRule(
    routePrefix: '/payments',
    operationId: null,
    prototypeModule: 'finance_payment',
  ),
  CapabilityRouteRule(
    routePrefix: '/clinic',
    operationId: null,
    prototypeModule: 'health',
  ),
  CapabilityRouteRule(
    routePrefix: '/security',
    operationId: null,
    prototypeModule: 'security',
  ),
];

bool isCapabilityUngated(String path) =>
    capabilityUngatedRoutes.contains(path) ||
    capabilityUngatedPrefixes.any(path.startsWith);

/// The most specific rule for [path], or null when no rule names it. A gated
/// path with no rule is denied by the admission functions (default deny).
CapabilityRouteRule? capabilityRuleFor(
  String path, {
  List<CapabilityRouteRule> rules = nativeCapabilityRules,
}) {
  CapabilityRouteRule? best;
  for (final rule in rules) {
    if (!rule.matches(path)) continue;
    if (best == null || rule.routePrefix.length > best.routePrefix.length) {
      best = rule;
    }
  }
  return best;
}
