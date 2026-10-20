import 'package:sentry_flutter/sentry_flutter.dart';

/// Telemetry privacy for Sentry (INV-SEC-035). The app renders student and
/// child data, so nothing visual or personal may leave the device.

/// Why Sentry is, or is not, active. Resolved once at start-up and logged.
enum SentryInitState {
  /// No DSN, debug/profile build: silently expected during development.
  disabledDebug,

  /// No DSN in a release build: reporting is OFF and this is logged loudly.
  disabledMissingDsnRelease,

  /// DSN present: reporting is configured.
  enabled,
}

/// Maps the DSN and build mode to an explicit [SentryInitState].
SentryInitState resolveSentryInitState({
  required String dsn,
  required bool isReleaseBuild,
}) {
  if (dsn.isNotEmpty) return SentryInitState.enabled;
  return isReleaseBuild
      ? SentryInitState.disabledMissingDsnRelease
      : SentryInitState.disabledDebug;
}

/// User-data keys that are non-personal triage dimensions (FLT-9).
const Set<String> sentryAllowedUserDataKeys = {'tenant_id', 'roles'};

/// Applies the privacy-critical options: no screenshots, no view tree, no
/// default PII.
void applySentryPrivacyOptions(SentryFlutterOptions options) {
  options.attachScreenshot = false;
  // Pre-existing experimental-API ignore, relocated from sentry_service.dart.
  // ignore: experimental_member_use
  options.attachViewHierarchy = false;
  options.sendDefaultPii = false;
}

/// Returns [user] reduced to its opaque id plus allow-listed triage data.
/// Email, username, name, IP address, geo and any other data are removed.
SentryUser? scrubSentryUser(SentryUser? user) {
  if (user == null) return null;
  final data = <String, dynamic>{
    for (final e in (user.data ?? const <String, dynamic>{}).entries)
      if (sentryAllowedUserDataKeys.contains(e.key)) e.key: e.value,
  };
  return SentryUser(id: user.id, data: data.isEmpty ? null : data);
}

/// Removes user PII beyond an opaque id from [event].
SentryEvent scrubSentryEvent(SentryEvent event) {
  final user = event.user;
  if (user == null) return event;
  return event.copyWith(user: scrubSentryUser(user));
}

/// Pre-send filter: drops everything when [dropAll] (debug/profile builds),
/// drops non-actionable connectivity errors, and scrubs PII from the rest.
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

/// Log line for a non-enabled [state]; the release case is explicit and loud.
String sentryInitMessage(SentryInitState state) {
  switch (state) {
    case SentryInitState.disabledMissingDsnRelease:
      return '[SentryService] ERROR: release build without SENTRY_DSN — '
          'crash reporting is DISABLED.';
    case SentryInitState.disabledDebug:
      return '[SentryService] No SENTRY_DSN configured — crash reporting '
          'disabled (debug). Set --dart-define=SENTRY_DSN=... to enable.';
    case SentryInitState.enabled:
      return '[SentryService] Sentry enabled.';
  }
}
