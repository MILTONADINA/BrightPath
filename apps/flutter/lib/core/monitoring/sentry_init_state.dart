import 'crash_inventory_gate.dart';

/// Why Sentry is, or is not, active (INV-SEC-045). Resolved once at start-up
/// and logged through the injected sink. Split out of `sentry_bootstrap.dart`
/// so that file stays under the Flutter lib line cap.
enum SentryInitState {
  /// No DSN, debug/profile build: expected during development.
  disabledDebug,

  /// No DSN in a release build: reporting is OFF and this is logged loudly.
  disabledMissingDsnRelease,

  /// DSN present without an approved CRASH inventory (FR-010/FR-011): OFF.
  disabledCrashInventory,

  /// DSN present and the CRASH inventory admitted: reporting is configured.
  enabled,

  /// DSN present but the SDK failed to start (e.g. malformed DSN): reporting
  /// is OFF, the app still starts.
  disabledInitFailed,
}

/// Maps the DSN and build mode to an explicit [SentryInitState].
SentryInitState resolveSentryInitState({
  required String dsn,
  required bool isReleaseBuild,
  CrashInventoryAdmission? crash,
}) {
  if (dsn.isNotEmpty) {
    return (crash ?? resolveCrashAdmission(dsn: dsn)).admitted
        ? SentryInitState.enabled
        : SentryInitState.disabledCrashInventory;
  }
  return isReleaseBuild
      ? SentryInitState.disabledMissingDsnRelease
      : SentryInitState.disabledDebug;
}

/// Log line for a [state]; the release-without-DSN case is explicit.
String sentryInitMessage(SentryInitState state) {
  switch (state) {
    case SentryInitState.disabledMissingDsnRelease:
      return '[SentryService] ERROR: release build without SENTRY_DSN — '
          'crash reporting is DISABLED.';
    case SentryInitState.disabledDebug:
      return '[SentryService] No SENTRY_DSN configured — crash reporting '
          'disabled (debug). Set --dart-define=SENTRY_DSN=... to enable.';
    case SentryInitState.disabledInitFailed:
      return '[SentryService] ERROR: Sentry failed to initialise (check '
          'SENTRY_DSN) — crash reporting is DISABLED.';
    case SentryInitState.disabledCrashInventory:
      return crashInventoryDisabledMessage;
    case SentryInitState.enabled:
      return '[SentryService] Sentry enabled (Dart errors only: native '
          'crashes are NOT reported, enableNativeCrashHandling is off).';
  }
}

/// Environments that sample every transaction and log verbosely; anything
/// else (including a misspelt `production`) is treated as production.
const Set<String> sentryNonProductionEnvironments = {
  'development',
  'staging',
  'test',
};
