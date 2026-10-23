import 'package:sentry_flutter/sentry_flutter.dart';

/// Validators for the short "label" fields of an event (INV-SEC-042). Each
/// returns the value only when it has the exact shape the SDK itself writes;
/// anything else is absent from the sent event, so an app- or user-supplied
/// string such as an e-mail address cannot ride in a label slot.

final RegExp _uuid = RegExp(
  r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-'
  r'[0-9a-fA-F]{12}$',
);

/// True when [v] is a UUID (tenant ids and the opaque user id).
bool isSentryUuid(String? v) => v != null && _uuid.hasMatch(v);

// `package@1.2.3+4`: the version part must start with a digit, so an e-mail
// address (`jane@x.com`) is not a release.
final RegExp _release = RegExp(
  r'^[A-Za-z][A-Za-z0-9_.-]{0,100}@\d+(?:\.\d+){1,3}(?:[+-][A-Za-z0-9.-]{1,40})?$',
);
final RegExp _dist = RegExp(r'^[0-9][A-Za-z0-9._-]{0,31}$');
final RegExp _identifier = RegExp(r'^[A-Za-z_$][A-Za-z0-9_$.<>]{0,100}$');
final RegExp _moduleName = RegExp(r'^[A-Za-z0-9_.$-]{1,200}$');
final RegExp _function =
    RegExp(r'^(?:<anonymous closure>|[A-Za-z0-9_$.<>]){1,200}$');
final RegExp _address = RegExp(r'^(?:0x)?[0-9a-fA-F]{1,16}$');
final RegExp _uiCategory = RegExp(r'^ui\.[a-z_]{1,30}$');
final RegExp _mechanismType = RegExp(r'^[A-Za-z][A-Za-z0-9_.]{0,60}$');

const Set<String> _environments = {
  'production',
  'staging',
  'development',
  'test',
};
const Set<String> _platforms = {
  'dart',
  'other',
  'native',
  'java',
  'cocoa',
  'javascript',
};
const Set<String> _eventTypes = {'transaction', 'default', 'error'};
const Set<String> _langs = {'dart', 'native', 'java', 'swift', 'objc'};
const Set<String> _breadcrumbCategories = {
  'app.lifecycle',
  'console',
  'device.connectivity',
  'device.event',
  'device.orientation',
  'device.screen',
  'http',
  'navigation',
  'system',
  'user',
};
const Set<String> _breadcrumbTypes = {
  'default',
  'debug',
  'error',
  'info',
  'navigation',
  'http',
  'query',
  'system',
  'user',
  'ui',
  'connectivity',
  'transaction',
};
const Set<String> _measurementNames = {
  'frames_total',
  'frames_slow',
  'frames_frozen',
  'frames_delay',
  'app_start_cold',
  'app_start_warm',
  'time_to_initial_display',
  'time_to_full_display',
};
const Set<String> _nameSources = {
  'custom',
  'url',
  'route',
  'view',
  'component',
  'task',
};

String? _match(RegExp r, String? v) => v != null && r.hasMatch(v) ? v : null;
String? _inSet(Set<String> s, String? v) =>
    v != null && s.contains(v) ? v : null;

String? scrubSentryRelease(String? v) => _match(_release, v);
String? scrubSentryDist(String? v) => _match(_dist, v);
String? scrubSentryEnvironment(String? v) => _inSet(_environments, v);
String? scrubSentryPlatform(String? v) => _inSet(_platforms, v);
String? scrubSentryEventType(String? v) => _inSet(_eventTypes, v);
String? scrubSentryLang(String? v) => _inSet(_langs, v);
String? scrubSentryTypeName(String? v) => _match(_identifier, v);
String? scrubSentryModule(String? v) => _match(_moduleName, v);
String? scrubSentryFunction(String? v) => _match(_function, v);
String? scrubSentryAddress(String? v) => _match(_address, v);
String? scrubSentryMechanismType(String? v) => _match(_mechanismType, v);

/// Breadcrumb label fields only; message and data are never kept.
/// `level` is a `SentryLevel` enum and cannot carry text.
Breadcrumb scrubSentryBreadcrumb(Breadcrumb b) => Breadcrumb(
      category: b.category != null &&
              (_breadcrumbCategories.contains(b.category) ||
                  _uiCategory.hasMatch(b.category!))
          ? b.category
          : null,
      level: b.level,
      type: _inSet(_breadcrumbTypes, b.type),
      timestamp: b.timestamp,
    );

/// Measurements keep only SDK-written names with numeric values and a unit
/// the SDK defines (a custom unit carries free text and is dropped).
Map<String, SentryMeasurement> scrubSentryMeasurements(
  Map<String, SentryMeasurement> input,
) =>
    {
      for (final e in input.entries)
        if (_measurementNames.contains(e.key) &&
            _measurementNames.contains(e.value.name))
          e.key: SentryMeasurement(
            e.value.name,
            e.value.value,
            unit: e.value.unit is CustomSentryMeasurementUnit
                ? null
                : e.value.unit,
          ),
    };

/// Transaction-name source reduced to the SDK's own closed set.
SentryTransactionInfo? scrubSentryTransactionInfo(SentryTransactionInfo? i) =>
    i == null
        ? null
        : SentryTransactionInfo(
            _nameSources.contains(i.source) ? i.source : 'custom',
          );

/// Log label for an arbitrary object: its type only. A message or
/// `toString()` can hold personal data and the device log is not private.
String sentryLogLabel(Object? o) => o.runtimeType.toString();
