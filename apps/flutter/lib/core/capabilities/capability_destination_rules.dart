/// Native route families and the atomic catalogue operation each requires
/// (feature 41 FR-009, FR-010).
///
/// operationId uses the requirement vocabulary returned by /me/capabilities,
/// not a Swagger operationId or a backend route-inventory id. A null binding
/// stays refused until the catalogue owner publishes its entry-handler mapping.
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
  /// Route prefix, with optional named segments; also matches children.
  final String routePrefix;

  /// Catalogue operation id; null means "not yet published: never admitted".
  final String? operationId;

  /// First network handler used to load this route; documentation, not authority.
  /// Multiple entries identify existing feed branches, never alternative grants.
  final List<String> firstBackendBindings;

  /// Feature-41 prototype module this route belongs to, if any.
  final String? prototypeModule;

  const CapabilityRouteRule({
    required this.routePrefix,
    required this.operationId,
    this.firstBackendBindings = const [],
    this.prototypeModule,
  });

  bool matches(String path) {
    final pattern = routePrefix.split('/');
    final segments = path.split('/');
    if (segments.length < pattern.length) return false;
    for (var i = 0; i < pattern.length; i++) {
      if (pattern[i].startsWith(':')) {
        if (segments[i].isEmpty) return false;
      } else if (pattern[i] != segments[i]) {
        return false;
      }
    }
    return true;
  }
}

/// Routes that need no operation: sign-in, account ceremonies and the landing
/// page and the not-available explanation itself. The `/sync/` and `/offline`
/// screens are local custody (feature 41 FR-009): a person must always be able
/// to see and settle their own unsent work. The auth redirect still runs first.
const capabilityUngatedRoutes = <String>{
  '/login',
  '/home',
  capabilityUnavailableRoute,
  '/sync/conflicts',
  '/sync/repair',
  '/offline',
  '/offline/attention',
  // The help and side-state pages those screens link to: local text only.
  '/offline/support',
  '/offline/side-state/unauthorized',
  '/offline/side-state/revoked',
  '/offline/side-state/profileDisabled',
  '/offline/side-state/unsupportedAppVersion',
  '/offline/side-state/providerDegraded',
};

/// Prefixes of account/identity ceremonies handled by the auth redirect.
const capabilityUngatedPrefixes = <String>['/account/'];

/// The fail-closed explanation route (outside the navigation shell).
const capabilityUnavailableRoute = '/capability-unavailable';

/// Production native rules. Longer prefixes are matched first, so
/// `/attendance/mark` (marking) is gated separately from `/attendance`
/// (viewing): two operations on one screen family are independent.
const nativeCapabilityRules = <CapabilityRouteRule>[
  // Legacy entry reads have no release-catalogue binding. Do not substitute a
  // later write's capability for the first read's missing authority.
  CapabilityRouteRule(
    routePrefix: '/attendance/mark',
    operationId: null,
    firstBackendBindings: ['GET /api/v1/students'],
  ),
  // Feature 31 FR-040: the class list is read from the stored-grant list, and
  // the screen is admitted on the capability that list requires.
  CapabilityRouteRule(
    routePrefix: '/attendance',
    operationId: 'BP-ATTENDANCE-COMMIT-001',
    firstBackendBindings: ['GET /api/v1/attendance/markable-classes'],
  ),
  CapabilityRouteRule(
    routePrefix: '/grades/entry',
    operationId: null,
    firstBackendBindings: ['GET /api/v1/classes'],
  ),
  CapabilityRouteRule(
    routePrefix: '/grades',
    operationId: null,
    firstBackendBindings: [
      'GET /api/v1/grades',
      'GET /api/v1/students/by-profile/:profileId/id',
      'GET /api/v1/parents/:parentId/linked-students',
    ],
  ),
  CapabilityRouteRule(
    routePrefix: '/messages/new',
    operationId: null,
    firstBackendBindings: ['GET /api/v1/conversations/available-teachers'],
  ),
  CapabilityRouteRule(
    routePrefix: '/messages',
    operationId: null,
    firstBackendBindings: ['GET /api/v1/messages/conversations'],
  ),
  CapabilityRouteRule(
    routePrefix: '/messages/:conversationId',
    operationId: null,
    firstBackendBindings: ['GET /api/v1/messages'],
  ),
  // release-catalogue.entries.ts: timetable.version.current_read has this
  // requirement_id, which is the verified capability projection's vocabulary.
  CapabilityRouteRule(
    routePrefix: '/timetable',
    operationId: 'BP-TIMETABLE-VIEW-001',
    firstBackendBindings: ['GET /api/v1/timetables/current'],
  ),
  CapabilityRouteRule(routePrefix: '/approvals', operationId: null),
  // Neither approvals nor notifications has a registered native screen yet.
  CapabilityRouteRule(routePrefix: '/notifications', operationId: null),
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
    // Prefer deeper rules, then static segments over parameters at that depth.
    final specificity = _specificity(rule);
    final bestSpecificity = best == null ? -1 : _specificity(best);
    if (best == null || specificity > bestSpecificity) {
      best = rule;
    }
  }
  return best;
}

int _specificity(CapabilityRouteRule rule) {
  final segments = rule.routePrefix.split('/');
  return segments.length * 1000 +
      segments.where((segment) => !segment.startsWith(':')).length;
}
