import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub.dart';

/// Context scrubbing (INV-SEC-038): contexts are rebuilt field by field.

/// Context keys kept after being rebuilt field by field (SDK-generated,
/// non-personal). `device` drops the user-set name, `app` the view names and
/// `os` the raw description; everything else (e.g. `culture`,
/// `flutter_error_details`) is removed.
const Set<String> sentryAllowedContextKeys = {
  'trace',
  'os',
  'runtimes',
  'app',
  'device',
};

Map<String, dynamic> _scrubExtras(Map<dynamic, dynamic> raw) => {
      for (final x in raw.entries)
        if (x.key is String &&
            (sentryExtraRules[x.key]?.call(x.value) ?? false))
          x.key as String: x.value,
    };

Map<String, dynamic> _pick(Map<dynamic, dynamic> m, Set<String> keep) => {
      for (final x in m.entries)
        if (x.key is String && keep.contains(x.key)) x.key as String: x.value,
    };

Object? _scrubContext(String key, Object? v) {
  if (v is Map<dynamic, dynamic>) {
    const keep = {
      'device': {'family', 'model', 'arch', 'brand', 'manufacturer'},
      'os': {'name', 'version', 'build', 'kernel_version', 'rooted', 'theme'},
      'app': {'app_name', 'app_version', 'app_identifier', 'app_build'},
    };
    return keep[key] == null ? null : _pick(v, keep[key]!);
  }
  if (v is SentryDevice) {
    return SentryDevice(
      family: v.family,
      model: v.model,
      arch: v.arch,
      brand: v.brand,
      manufacturer: v.manufacturer,
      simulator: v.simulator,
      memorySize: v.memorySize,
      orientation: v.orientation,
    );
  }
  if (v is SentryOperatingSystem) {
    return SentryOperatingSystem(
      name: v.name,
      version: v.version,
      build: v.build,
      kernelVersion: v.kernelVersion,
      rooted: v.rooted,
      theme: v.theme,
    );
  }
  if (v is SentryApp) {
    return SentryApp(
      name: v.name,
      version: v.version,
      identifier: v.identifier,
      build: v.build,
      buildType: v.buildType,
      inForeground: v.inForeground,
    );
  }
  return null;
}

/// Trace context without its free-form `data` and description.
SentryTraceContext scrubSentryTrace(SentryTraceContext t) => SentryTraceContext(
      traceId: t.traceId,
      spanId: t.spanId,
      parentSpanId: t.parentSpanId,
      sampled: t.sampled,
      operation: t.operation,
      status: t.status,
      origin: t.origin,
    );

Contexts scrubSentryContexts(Contexts input) {
  final contexts = Contexts();
  for (final e in input.entries) {
    if (e.key == 'runtimes' && e.value is List) {
      contexts.runtimes = [
        for (final r in (e.value as List).whereType<SentryRuntime>())
          SentryRuntime(
            key: r.key,
            name: r.name,
            version: r.version,
            compiler: r.compiler,
            build: r.build,
          ),
      ];
    } else if (e.key == 'trace') {
      final v = e.value;
      if (v is SentryTraceContext) contexts[e.key] = scrubSentryTrace(v);
    } else if (sentryAllowedContextKeys.contains(e.key)) {
      final c = _scrubContext(e.key, e.value);
      if (c != null) contexts[e.key] = c;
    } else if (e.key == 'extras' && e.value is Map<dynamic, dynamic>) {
      final kept = _scrubExtras(e.value as Map<dynamic, dynamic>);
      if (kept.isNotEmpty) contexts[e.key] = kept;
    }
  }
  return contexts;
}
