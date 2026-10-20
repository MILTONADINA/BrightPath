import 'package:sentry_flutter/sentry_flutter.dart';

/// Telemetry privacy for Sentry (INV-SEC-038). The app renders student and
/// child data, so nothing visual or personal may leave the device.
///
/// Scope of the pre-send scrub (INV-SEC-038): user, request, server name,
/// event message, exception values, event extras, breadcrumb messages/data
/// and the `extras` context are reduced or removed. Tags, release,
/// environment, transaction, stack traces and exception types are kept as
/// non-personal triage dimensions.

/// User-data keys that are non-personal triage dimensions (FLT-9).
const Set<String> sentryAllowedUserDataKeys = {'tenant_id', 'roles'};

/// `extras` keys that are fixed, non-personal triage values. Everything else
/// (URLs, raw error text, ids) is removed from the `extras` context.
const Set<String> sentryAllowedExtraKeys = {
  'reason',
  'method',
  'status',
  'corrupt',
  'salvaged',
  'error_type',
};

/// Applies the privacy-critical options: no screenshots, no view tree, no
/// default PII.
void applySentryPrivacyOptions(SentryFlutterOptions options) {
  options.attachScreenshot = false;
  // Pre-existing experimental-API ignore, relocated from sentry_service.dart.
  // ignore: experimental_member_use
  options.attachViewHierarchy = false;
  options.sendDefaultPii = false;
}

/// Allow-listed user triage data: tenant id + comma-joined roles (FLT-9).
/// Empty strings are treated as absent.
Map<String, dynamic>? buildSentryUserData({
  String? tenantId,
  List<String>? roles,
}) {
  final cleanRoles = (roles ?? const <String>[]).where((r) => r.isNotEmpty);
  final data = <String, dynamic>{
    if (tenantId != null && tenantId.isNotEmpty) 'tenant_id': tenantId,
    if (cleanRoles.isNotEmpty) 'roles': cleanRoles.join(','),
  };
  return data.isEmpty ? null : data;
}

/// Builds the only user Sentry may see: opaque [id] plus allow-listed triage
/// data. Null or empty [id] means signed out / unknown (returns null).
SentryUser? buildSentryUser({
  String? id,
  String? tenantId,
  List<String>? roles,
}) {
  if (id == null || id.isEmpty) return null;
  return SentryUser(
    id: id,
    data: buildSentryUserData(tenantId: tenantId, roles: roles),
  );
}

/// Returns [user] reduced to its opaque id plus allow-listed triage data.
/// Email, username, name, IP address, segment, geo and any other data are
/// removed. A user without an id is dropped entirely.
SentryUser? scrubSentryUser(SentryUser? user) {
  if (user == null) return null;
  final data = user.data ?? const <String, dynamic>{};
  return buildSentryUser(
    id: user.id,
    tenantId: _nonEmpty(data['tenant_id']),
    roles: _nonEmpty(data['roles'])?.split(','),
  );
}

String? _nonEmpty(Object? v) => v is String && v.isNotEmpty ? v : null;

/// Removes personal data from [event]: see the scope note at the top of this
/// file. Builds a new event so fields without a `copyWith` null-out path
/// (request, serverName, message, extra) are genuinely absent.
SentryEvent scrubSentryEvent(SentryEvent event) {
  final contexts = Contexts();
  for (final e in event.contexts.entries) {
    if (e.key == 'extras') {
      final raw = e.value;
      if (raw is Map) {
        final kept = <String, dynamic>{
          for (final x in raw.entries)
            if (sentryAllowedExtraKeys.contains(x.key))
              x.key as String: x.value,
        };
        if (kept.isNotEmpty) contexts[e.key] = kept;
      }
    } else {
      contexts[e.key] = e.value;
    }
  }
  return SentryEvent(
    eventId: event.eventId,
    timestamp: event.timestamp,
    modules: event.modules,
    tags: event.tags,
    fingerprint: event.fingerprint,
    breadcrumbs: event.breadcrumbs?.map(_scrubBreadcrumb).toList(),
    exceptions: event.exceptions?.map(_scrubException).toList(),
    threads: event.threads,
    sdk: event.sdk,
    platform: event.platform,
    logger: event.logger,
    release: event.release,
    dist: event.dist,
    environment: event.environment,
    transaction: event.transaction,
    throwable: event.throwable,
    level: event.level,
    culprit: event.culprit,
    user: scrubSentryUser(event.user),
    contexts: contexts,
    debugMeta: event.debugMeta,
    type: event.type,
  );
}

Breadcrumb _scrubBreadcrumb(Breadcrumb b) => Breadcrumb(
      category: b.category,
      level: b.level,
      type: b.type,
      timestamp: b.timestamp,
    );

SentryException _scrubException(SentryException x) => SentryException(
      type: x.type,
      module: x.module,
      stackTrace: x.stackTrace,
      mechanism: x.mechanism,
      threadId: x.threadId,
      value: '',
    );

/// Pre-send filter: drops everything when [dropAll] (debug/profile builds),
/// drops non-actionable connectivity errors, and scrubs the rest.
SentryEvent? filterSentryEvent(SentryEvent event, {required bool dropAll}) {
  if (dropAll) return null;
  final message = event.throwable?.toString().toLowerCase();
  if (message != null &&
      (message.contains('socketexception') ||
          message.contains('connection refused') ||
          message.contains('network is unreachable'))) {
    return null;
  }
  return scrubSentryEvent(event);
}
