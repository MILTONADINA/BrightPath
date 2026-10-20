import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub_trace.dart';
import 'sentry_user.dart';

/// Event-level pre-send scrub (INV-SEC-038). The output is built from
/// allow-lists: anything not named here is absent from the sent event.

/// Safe identifier-like value (screen names, error types, reasons).
final RegExp _safeToken = RegExp(r'^[A-Za-z][A-Za-z0-9_.-]{0,63}$');

/// Tag keys that are fixed triage dimensions; values must be safe tokens.
const Set<String> sentryAllowedTagKeys = {
  'screen',
  'event.origin',
  'event.environment',
  'handled',
};

/// `extras` keys that are fixed, non-personal triage values. Values must be
/// numbers, booleans or short snake_case tokens; free text is removed.
const Set<String> sentryAllowedExtraKeys = {
  'reason',
  'method',
  'status',
  'corrupt',
  'salvaged',
  'error_type',
};
final RegExp _extraToken = RegExp(r'^[A-Za-z][A-Za-z0-9_]{0,39}$');

/// Context keys kept as-is (SDK-generated, non-personal). `device` is rebuilt
/// without the user-set name; everything else (e.g. `culture`,
/// `flutter_error_details`) is removed.
const Set<String> sentryAllowedContextKeys = {'trace', 'os', 'runtime', 'app'};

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

Map<String, String>? _scrubTags(Map<String, String>? tags) => {
      for (final t in (tags ?? const <String, String>{}).entries)
        if (sentryAllowedTagKeys.contains(t.key) &&
            _safeToken.hasMatch(t.value))
          t.key: t.value,
    };

Map<String, dynamic> _scrubExtras(Map<dynamic, dynamic> raw) => {
      for (final x in raw.entries)
        if (x.key is String && sentryAllowedExtraKeys.contains(x.key))
          if (x.value is num ||
              x.value is bool ||
              (x.value is String && _extraToken.hasMatch(x.value as String)))
            x.key as String: x.value,
    };

Object? _scrubDevice(Object? d) {
  if (d is SentryDevice) {
    return SentryDevice(
      family: d.family,
      model: d.model,
      arch: d.arch,
      brand: d.brand,
      manufacturer: d.manufacturer,
      simulator: d.simulator,
      memorySize: d.memorySize,
      orientation: d.orientation,
    );
  }
  if (d is Map<dynamic, dynamic>) {
    const keep = {'family', 'model', 'arch', 'brand', 'manufacturer'};
    return {
      for (final x in d.entries)
        if (x.key is String && keep.contains(x.key)) x.key: x.value,
    };
  }
  return null;
}

Contexts _scrubContexts(Contexts input) {
  final contexts = Contexts();
  for (final e in input.entries) {
    if (sentryAllowedContextKeys.contains(e.key)) {
      contexts[e.key] = e.value;
    } else if (e.key == 'device') {
      final d = _scrubDevice(e.value);
      if (d != null) contexts[e.key] = d;
    } else if (e.key == 'extras' && e.value is Map<dynamic, dynamic>) {
      final kept = _scrubExtras(e.value as Map<dynamic, dynamic>);
      if (kept.isNotEmpty) contexts[e.key] = kept;
    }
  }
  return contexts;
}

Breadcrumb _scrubBreadcrumb(Breadcrumb b) => Breadcrumb(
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
      tags: _scrubTags(event.tags),
      fingerprint: event.fingerprint,
      breadcrumbs: event.breadcrumbs?.map(_scrubBreadcrumb).toList(),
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
      contexts: _scrubContexts(event.contexts),
      debugMeta: event.debugMeta,
      type: event.type,
    );

/// Scrubs a performance [SentryTransaction] and keeps its type, so the SDK's
/// transaction pipeline never receives a plain event. Child spans are
/// removed (their descriptions and data can carry route/widget text) and the
/// trace context's free-form data is dropped; the transaction keeps its
/// sanitised name, timing and measurements.
///
/// Known limit: the transaction-level `extra` map (the tracer's own data)
/// can only be replaced through a deprecated or internal SDK member, which
/// this repo forbids suppressing. The app never sets transaction data, and
/// navigation auto-transactions - the only SDK source of app-derived data
/// (raw route arguments) - are disabled in `SentryService.navigatorObserver`.
SentryTransaction scrubSentryTransaction(SentryTransaction t) {
  t.spans.clear();
  final scrubbed = t.copyWith(
    transaction: scrubSentryName(t.transaction),
    tags: _scrubTags(t.tags),
    user: scrubSentryUser(t.user),
    contexts: _scrubContexts(t.contexts),
    breadcrumbs: t.breadcrumbs?.map(_scrubBreadcrumb).toList(),
  );
  final trace = scrubbed.contexts.trace;
  if (trace != null) {
    scrubbed.contexts.trace = SentryTraceContext(
      traceId: trace.traceId,
      spanId: trace.spanId,
      parentSpanId: trace.parentSpanId,
      sampled: trace.sampled,
      operation: trace.operation,
      status: trace.status,
      origin: trace.origin,
    );
  }
  return scrubbed;
}
