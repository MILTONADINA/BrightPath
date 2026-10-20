import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub_contexts.dart';
import 'sentry_scrub_trace.dart';
import 'sentry_user.dart';

export 'sentry_scrub_contexts.dart';

/// Event-level pre-send scrub (INV-SEC-038). The output is built from
/// allow-lists: anything not named here is absent from the sent event.

/// Closed value sets for the tag keys. A free-form token cannot be told from
/// a person's name, so a tag survives only if its value is on this list.
const Map<String, Set<String>> sentryAllowedTags = {
  // Top-level route segments of `lib/core/router`; add a screen here when a
  // route is added.
  'screen': {
    'account',
    'attendance',
    'clinic',
    'grades',
    'home',
    'login',
    'messages',
    'payments',
    'security',
    'timetable',
  },
  // Written by the SDK's own integrations.
  'event.origin': {'flutter', 'dart', 'android', 'ios'},
  'event.environment': {'dart', 'java', 'native', 'swift', 'objc'},
  'handled': {'yes', 'no'},
};

const Set<String> _httpMethods = {
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
};

const Set<String> _reasons = {
  'top_level_unparseable',
  'not_a_list',
  'per_entry_salvage',
};

/// `extras` keys and the only values each may carry: closed sets, bounded
/// numbers, or a Dart exception type name. Everything else is removed.
final Map<String, bool Function(Object?)> sentryExtraRules = {
  'reason': (v) => _reasons.contains(v),
  'method': (v) => _httpMethods.contains(v),
  'status': (v) => v is int && v >= 100 && v <= 599,
  'corrupt': (v) => v is int && v >= 0 && v <= 100000,
  'salvaged': (v) => v is int && v >= 0 && v <= 100000,
  'error_type': (v) =>
      v is String &&
      RegExp(r'^_?[A-Z][A-Za-z0-9]{0,60}(Exception|Error)$').hasMatch(v),
};

/// Route-like names keep their static segments; segments holding a digit or
/// longer than 24 chars become `:id`. Anything else unsafe is redacted.
String? scrubSentryName(String? name) {
  if (name == null || name.isEmpty) return name;
  if (!RegExp(r'^[A-Za-z0-9_/.:-]{1,128}$').hasMatch(name)) {
    return '<redacted>';
  }
  return name
      .split('/')
      .map((s) => RegExp(r'\d').hasMatch(s) || s.length > 24 ? ':id' : s)
      .join('/');
}

Map<String, String>? scrubSentryTags(Map<String, String>? tags) => {
      for (final t in (tags ?? const <String, String>{}).entries)
        if (sentryAllowedTags[t.key]?.contains(t.value) ?? false)
          t.key: t.value,
    };

Breadcrumb scrubSentryBreadcrumb(Breadcrumb b) => Breadcrumb(
      category: b.category,
      level: b.level,
      type: b.type,
      timestamp: b.timestamp,
    );

/// Removes personal data from [event] (INV-SEC-038). Builds a new event so
/// fields without a `copyWith` null-out path (request, serverName, message,
/// extra, culprit) are genuinely absent. Kept: ids, timestamps, level,
/// release/environment, sanitised transaction name, allow-listed tags and
/// contexts, exception types and frames without variables, breadcrumb
/// category/level/type/time. Everything else is dropped.
SentryEvent scrubSentryEvent(SentryEvent event) => SentryEvent(
      eventId: event.eventId,
      timestamp: event.timestamp,
      modules: event.modules,
      tags: scrubSentryTags(event.tags),
      fingerprint: event.fingerprint,
      breadcrumbs: event.breadcrumbs?.map(scrubSentryBreadcrumb).toList(),
      exceptions: event.exceptions?.map(scrubException).toList(),
      threads: event.threads?.map(scrubThread).toList(),
      sdk: event.sdk,
      platform: event.platform,
      logger: event.logger,
      release: event.release,
      dist: event.dist,
      environment: event.environment,
      transaction: scrubSentryName(event.transaction),
      throwable: event.throwable,
      level: event.level,
      user: scrubSentryUser(event.user),
      contexts: scrubSentryContexts(event.contexts),
      debugMeta: event.debugMeta,
      type: event.type,
    );
