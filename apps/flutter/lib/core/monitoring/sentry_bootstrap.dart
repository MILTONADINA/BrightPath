import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import 'crash_canary_denial.dart';
import 'crash_inventory_gate.dart';
import 'sentry_init_state.dart';
import 'sentry_privacy.dart';

// The init-state vocabulary is part of this file's public surface; it lives in
// `sentry_init_state.dart` only to keep this file under the line cap.
export 'sentry_init_state.dart';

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
  // 10.x streams spans as their own envelope items, which no scrubber here
  // validates and which the envelope scrub therefore drops. Static keeps the
  // transaction pipeline the scrubbers cover (beforeSendTransaction plus the
  // envelope scrub), as in 8.x (INV-SEC-045).
  options.traceLifecycle = SentryTraceLifecycle.static;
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
  // 10.x removed `enableLogs`: structured logs are always on. The app never
  // emits one and no scrubber validates a log payload, so every log is
  // dropped before send, which is the 10.x form of the old off switch
  // (INV-SEC-045).
  options.beforeSendLog = (SentryLog l, Hint h) => null;
  // Without this a transaction falls through to beforeSend, whose plain-event
  // result the SDK then casts to SentryTransaction (INV-SEC-045).
  options.beforeSendTransaction =
      (SentryTransaction t, Hint _) => filterSentryTransaction(
            t,
            dropAll: dropAll,
          );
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
