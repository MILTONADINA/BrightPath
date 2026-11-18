import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import 'crash_canary_denial.dart';
import 'crash_inventory_gate.dart';
import 'sentry_privacy.dart';

/// Why Sentry is, or is not, active (INV-SEC-045). Resolved once at start-up
/// and logged through the injected sink.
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

/// Applies every option Sentry runs with. Extracted from the init call so the
/// wiring (privacy options, scrub hook, debug drop) is unit-testable.
void configureSentryOptions(
  SentryFlutterOptions options, {
  required String dsn,
  required String environment,
  required bool dropAll,
  bool releaseMode = kReleaseMode,
}) {
  options.dsn = dsn;
  options.environment = environment;
  // Sample 100 % of transactions only in the closed set of non-production
  // environments; production and any unrecognised name get 20 %.
  final nonProduction = sentryNonProductionEnvironments.contains(environment);
  options.tracesSampleRate = nonProduction ? 1.0 : 0.2;
  // No screenshots / view tree / default PII (INV-SEC-045).
  applySentryPrivacyOptions(options);
  // Tracing stays on by design: its transactions pass the transaction scrub
  // (route-safe names, no spans) and the envelope scrub (INV-SEC-045).
  options.enableAutoPerformanceTracing = true;
  options.enableUserInteractionTracing = true;
  // The SDK debug logger prints raw exception text, so never in a release
  // build, whatever SENTRY_ENVIRONMENT says (INV-SEC-045).
  options.debug = !releaseMode && nonProduction;
  // The envelope header is written after beforeSend*; reduce it in the
  // transport (INV-SEC-045).
  options.addIntegration(EnvelopeScrubIntegration());
  options.beforeSend = (SentryEvent e, Hint h) {
    return filterSentryEvent(e, dropAll: dropAll, hint: h);
  };
  // Breadcrumbs are attached to events by the SDK itself; reduce them at
  // the source as well (INV-SEC-045).
  options.beforeBreadcrumb =
      (Breadcrumb? b, Hint h) => filterSentryBreadcrumb(b, dropAll: dropAll);
  // Without this a transaction falls through to beforeSend, whose plain-event
  // result the SDK then casts to SentryTransaction (INV-SEC-045).
  options.beforeSendTransaction =
      (SentryTransaction t) => filterSentryTransaction(t, dropAll: dropAll);
  // Canary denial, minimal fields, withdrawal gate, no offline cache (FR-010).
  applyCrashCollectionPolicy(options);
}

/// Navigation observer that records breadcrumbs only. Auto-transactions attach
/// raw route arguments (ids, query data) to the transaction, so they stay off
/// (INV-SEC-045). [hub] is injectable for tests.
SentryNavigatorObserver sentryNavigatorObserver({Hub? hub}) =>
    SentryNavigatorObserver(hub: hub, enableAutoTransactions: false);

/// The observer the app mounts: the Sentry one only when [active], otherwise
/// a no-op. This and [sentryNavigatorObserver] are the only places a
/// `SentryNavigatorObserver` is constructed (enforced by Semgrep).
NavigatorObserver navigatorObserverFor({required bool active, Hub? hub}) =>
    active ? sentryNavigatorObserver(hub: hub) : NavigatorObserver();

/// Signature of [SentryFlutter.init], injectable for tests.
typedef SentryInitializer = Future<void> Function(
  FlutterOptionsConfiguration optionsConfiguration, {
  AppRunner? appRunner,
});

/// Resolves the init state, logs it via [log] and either runs [appRunner]
/// directly (disabled) or starts Sentry through [initializer] (enabled).
/// [onActive] fires just before [appRunner] when Sentry is active, so errors
/// and user context set during start-up are not dropped. A failing
/// [initializer] (the SDK throws on a malformed DSN before [appRunner]) is
/// caught: its type is logged, the state is [SentryInitState.disabledInitFailed]
/// and [appRunner] still runs once.
Future<SentryInitState> startSentry({
  required String dsn,
  required String environment,
  required FutureOr<void> Function() appRunner,
  required SentryInitializer initializer,
  bool isReleaseBuild = kReleaseMode,
  bool dropAll = kDebugMode || kProfileMode,
  void Function(String message) log = _defaultLog,
  void Function()? onActive,
  CrashInventoryAdmission? crash,
}) async {
  final state = resolveSentryInitState(
    dsn: dsn,
    isReleaseBuild: isReleaseBuild,
    crash: crash,
  );
  log(sentryInitMessage(state));
  if (state != SentryInitState.enabled) {
    await appRunner();
    return state;
  }
  var appStarted = false;
  try {
    await initializer(
      (options) => configureSentryOptions(
        options,
        dsn: dsn,
        environment: environment,
        dropAll: dropAll,
      ),
      appRunner: () {
        // The SDK may call this more than once; the app starts once.
        if (appStarted) return null;
        appStarted = true;
        try {
          onActive?.call();
        } catch (e) {
          // A failing hook must not stop the app from starting.
          log('[SentryService] onActive failed: ${sentryLogLabel(e)}');
        }
        return appRunner();
      },
    );
  } catch (e) {
    // Once the app is running, its own failure is not an init failure.
    if (appStarted) rethrow;
    log('${sentryInitMessage(SentryInitState.disabledInitFailed)} '
        '(${sentryLogLabel(e)})');
    await appRunner();
    return SentryInitState.disabledInitFailed;
  }
  return state;
}

void _defaultLog(String message) => debugPrint(message);
