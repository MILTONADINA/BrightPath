import 'capability_destination_rules.dart';
import 'capability_projection.dart';

/// Pure admission decisions for native navigation and direct routes
/// (feature 41 FR-009, FR-010). No role label, route table entry or screen
/// existence is an input: only the projection and the rule's operation id.

/// Whether [path] may be shown. Ungated routes always pass; every other path
/// needs a rule whose operation the usable projection admits.
bool isRouteAdmitted(
  String path,
  CapabilityProjection projection,
  CapabilityContext context, {
  List<CapabilityRouteRule> rules = nativeCapabilityRules,
}) {
  if (isCapabilityUngated(path)) return true;
  final rule = capabilityRuleFor(path, rules: rules);
  if (rule == null) return false;
  return projection.admits(rule.operationId, context);
}

/// Filters [destinations] to those whose route is admitted. [routeOf] reads a
/// destination's route, so any destination type (shell items, dashboard
/// tiles, quick links) can be filtered. Order is preserved.
List<T> admittedDestinations<T>(
  List<T> destinations,
  CapabilityProjection projection,
  CapabilityContext context, {
  required String Function(T destination) routeOf,
  List<CapabilityRouteRule> rules = nativeCapabilityRules,
}) =>
    [
      for (final d in destinations)
        if (isRouteAdmitted(routeOf(d), projection, context, rules: rules)) d,
    ];

/// The reason a route is not admitted, for the explanation screen. Uses the
/// projection's own failure first so a stale or missing projection is not
/// presented as a per-operation decision.
String capabilityDenialReason(
  CapabilityProjection projection,
  CapabilityContext context,
) {
  switch (projection.usability(context)) {
    case CapabilityUsability.usable:
      return 'not_admitted';
    case CapabilityUsability.loading:
      return CapabilityReasonCodes.loading;
    case CapabilityUsability.unavailable:
      return 'projection_unavailable';
    case CapabilityUsability.authorityUnavailable:
      return CapabilityReasonCodes.authorityUnavailable;
    case CapabilityUsability.incomplete:
      return 'projection_incomplete';
    case CapabilityUsability.stale:
      return 'projection_stale';
    case CapabilityUsability.otherPrincipal:
      return 'projection_other_principal';
  }
}

/// Router redirect for capability admission. Call it only after the auth
/// redirect returned null (signed-in, no ceremony pending).
///
/// - An admitted or ungated route: null (stay).
/// - Any other route, including a deep link to a prototype: the explanation
///   route, carrying the original location so it can be resumed if the
///   projection later admits it (for example once it finishes loading).
/// - On the explanation route: return to `from` once it is admitted.
String? capabilityRedirect(
  Uri location,
  CapabilityProjection projection,
  CapabilityContext context, {
  List<CapabilityRouteRule> rules = nativeCapabilityRules,
}) {
  final path = location.path;
  if (path == capabilityUnavailableRoute) {
    final from = location.queryParameters['from'];
    if (from == null || from.isEmpty) return null;
    final fromUri = Uri.tryParse(from);
    if (fromUri == null || fromUri.hasScheme || fromUri.hasAuthority) {
      return null;
    }
    if (fromUri.path == capabilityUnavailableRoute) return null;
    if (isCapabilityUngated(fromUri.path)) return null;
    return isRouteAdmitted(fromUri.path, projection, context, rules: rules)
        ? from
        : null;
  }
  if (isRouteAdmitted(path, projection, context, rules: rules)) return null;
  return Uri(
    path: capabilityUnavailableRoute,
    queryParameters: {
      'from': location.toString(),
      'reason': capabilityDenialReason(projection, context),
    },
  ).toString();
}
