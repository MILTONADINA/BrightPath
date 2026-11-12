import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub.dart';

/// Context scrubbing (INV-SEC-045): contexts are rebuilt field by field.
///
/// Feature 81 FR-006: no root, debug or device-status field (`os.rooted`,
/// `device.simulator`, `app.build_type`) is forwarded until feature 83
/// approves an exact field inventory; the rebuilt contexts omit them.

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

// Context values are checked as well as context keys (INV-SEC-045): an SDK
// field such as `brand` or `app_name` is not personal by name, but the string
// in it is whatever the platform or app put there. None of these shapes allows
// a space or an `@`, so an e-mail address or a "First Last" name is dropped.
final RegExp _label = RegExp(r'^[A-Za-z0-9][A-Za-z0-9_.,+-]{0,60}$');
// A device `model` is the OS-reported marketing name (`Pixel 7 Pro`), so up to
// three single-space-separated tokens are kept; it is not a user-set field.
final RegExp _modelLabel = RegExp(
  r'^[A-Za-z0-9][A-Za-z0-9_.,+-]{0,30}(?: [A-Za-z0-9_.,+-]{1,30}){0,2}$',
);
final RegExp _versionLike = RegExp(r'^[0-9][A-Za-z0-9._+-]{0,40}$');
final RegExp _opLike = RegExp(r'^[a-z][a-z0-9_.]{0,60}$');
final RegExp _runtimeVersion =
    RegExp(r'^\d+(?:\.\d+){1,3}(?:[-+][A-Za-z0-9.]{1,30})?');

String? _ok(RegExp r, String? v) => v != null && r.hasMatch(v) ? v : null;
String? _lbl(String? v) => _ok(_label, v);
String? _model(String? v) => _ok(_modelLabel, v);
String? _ver(String? v) => _ok(_versionLike, v);
String? _theme(String? v) => v == 'light' || v == 'dark' ? v : null;

/// A runtime version is `Platform.version` text (`3.5.0 (stable) ... on
/// "macos_arm64"`); only its leading version number is kept.
String? _runtimeVer(String? v) =>
    v == null ? null : _runtimeVersion.firstMatch(v)?.group(0);

Object? Function(Object?) _str(String? Function(String?) f) =>
    (v) => v is String ? f(v) : null;

final Map<String, Map<String, Object? Function(Object?)>> _mapRules = {
  'device': {
    'family': _str(_lbl),
    'model': _str(_model),
    'arch': _str(_lbl),
    'brand': _str(_lbl),
    'manufacturer': _str(_lbl),
  },
  'os': {
    'name': _str(_lbl),
    'version': _str(_ver),
    'build': _str(_lbl),
    'kernel_version': _str(_lbl),
    'theme': _str(_theme),
  },
  'app': {
    'app_name': _str(_lbl),
    'app_version': _str(_ver),
    'app_identifier': _str(_lbl),
    'app_build': _str(_lbl),
  },
};

Map<String, dynamic> _pick(
  Map<dynamic, dynamic> m,
  Map<String, Object? Function(Object?)> rules,
) =>
    {
      for (final x in m.entries)
        if (x.key is String && rules[x.key] != null)
          if (rules[x.key]!(x.value) case final Object kept)
            x.key as String: kept,
    };

Object? _scrubContext(String key, Object? v) {
  if (v is Map<dynamic, dynamic>) {
    final rules = _mapRules[key];
    return rules == null ? null : _pick(v, rules);
  }
  if (v is SentryDevice) {
    return SentryDevice(
      family: _lbl(v.family),
      model: _model(v.model),
      arch: _lbl(v.arch),
      brand: _lbl(v.brand),
      manufacturer: _lbl(v.manufacturer),
      memorySize: v.memorySize,
      orientation: v.orientation,
    );
  }
  if (v is SentryOperatingSystem) {
    return SentryOperatingSystem(
      name: _lbl(v.name),
      version: _ver(v.version),
      build: _lbl(v.build),
      kernelVersion: _lbl(v.kernelVersion),
      theme: _theme(v.theme),
    );
  }
  if (v is SentryApp) {
    return SentryApp(
      name: _lbl(v.name),
      version: _ver(v.version),
      identifier: _lbl(v.identifier),
      build: _lbl(v.build),
      inForeground: v.inForeground,
    );
  }
  return null;
}

/// Trace context without its free-form `data` and description; operation and
/// origin keep only the dotted lower-case shape the SDK writes.
SentryTraceContext scrubSentryTrace(SentryTraceContext t) => SentryTraceContext(
      traceId: t.traceId,
      spanId: t.spanId,
      parentSpanId: t.parentSpanId,
      sampled: t.sampled,
      operation: _ok(_opLike, t.operation) ?? 'unknown',
      status: t.status,
      origin: _ok(_opLike, t.origin),
    );

Contexts scrubSentryContexts(Contexts input) {
  final contexts = Contexts();
  for (final e in input.entries) {
    if (e.key == 'runtimes' && e.value is List) {
      contexts.runtimes = [
        for (final r in (e.value as List).whereType<SentryRuntime>())
          SentryRuntime(
            key: _lbl(r.key),
            name: _lbl(r.name),
            version: _runtimeVer(r.version),
            compiler: _lbl(r.compiler),
            build: _lbl(r.build),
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
