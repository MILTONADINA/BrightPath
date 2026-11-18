import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_bootstrap.dart';
import 'sentry_privacy.dart';

// Feature 83 FR-005/FR-011: re-exported so auth sign-out can withdraw crash
// consent without growing auth_service.dart past the 200-line cap.
export 'crash_consent_queue.dart' show CrashConsentQueue;

/// Centralised Sentry integration for BrightPath: wraps [SentryFlutter.init]
/// with project config plus convenience capture methods. If no DSN is
/// configured (common in local dev), all Sentry calls degrade gracefully to
/// [debugPrint] — the app never crashes due to missing telemetry.
class SentryService {
  SentryService._();

  static bool _initialised = false;

  /// True once [init] has completed successfully with a real DSN.
  static bool get isInitialised => _initialised;

  static const String _dsn = String.fromEnvironment('SENTRY_DSN');

  /// Application environment, defaults to 'development'.
  static const String _environment = String.fromEnvironment(
    'SENTRY_ENVIRONMENT',
    defaultValue: 'development',
  );

  /// Initialises Sentry and runs [appRunner] inside the Sentry error zone.
  /// Must be called instead of [runApp] (installs the FlutterError and
  /// PlatformDispatcher handlers). Empty DSN → [appRunner] runs directly.
  static Future<void> init({
    required FutureOr<void> Function() appRunner,
    @visibleForTesting String? dsn,
    @visibleForTesting SentryInitializer? initializer,
    @visibleForTesting bool? isReleaseBuild,
    @visibleForTesting void Function(String message)? log,
  }) async {
    final state = await startSentry(
      dsn: dsn ?? _dsn,
      environment: _environment,
      appRunner: appRunner,
      initializer: initializer ?? SentryFlutter.init,
      isReleaseBuild: isReleaseBuild ?? kReleaseMode,
      log: log ?? debugPrint,
      onActive: () => _initialised = true,
    );
    lastInitState = state;
    if (state == SentryInitState.enabled) {
      _initialised = true;
      debugPrint('[SentryService] Initialised (env=$_environment)');
    }
  }

  /// Last resolved init state (null before [init]); exposed for tests.
  @visibleForTesting
  static SentryInitState? lastInitState;

  /// Scope access, replaceable in tests so [setUser] can be observed without
  /// a live Sentry client.
  @visibleForTesting
  static FutureOr<void> Function(ScopeCallback) configureScope =
      Sentry.configureScope;

  /// Forces the initialised flag in tests.
  @visibleForTesting
  static set initialisedForTest(bool value) => _initialised = value;

  /// Logs a capture without ever throwing. Only the exception's type is
  /// logged, never its text (the device log is not private).
  static void _logCapture(Object? exception) {
    try {
      debugPrint(
        '[SentryService] captureException: ${sentryLogLabel(exception)}',
      );
    } catch (_) {
      debugPrint('[SentryService] captureException: <unprintable>');
    }
  }

  /// Captures an exception together with optional structured [extras]. Safe
  /// to call when Sentry is not initialised — falls back to [debugPrint].
  static Future<void> captureException(
    dynamic exception, {
    StackTrace? stackTrace,
    Map<String, dynamic>? extras,
    String? screenName,
  }) async {
    _logCapture(exception);

    if (!_initialised) return;

    await Sentry.captureException(
      exception,
      stackTrace: stackTrace,
      withScope: (Scope scope) {
        if (screenName != null) {
          scope.setTag('screen', screenName);
        }
        if (extras != null && extras.isNotEmpty) {
          scope.setContexts('extras', extras);
        }
      },
    );
  }

  /// Records a non-fatal event at [level]. It takes no message text: the
  /// message is never sent (INV-SEC-045), so the API cannot be handed one.
  /// Only [extras] on the closed key set of `sentryExtraRules` reach Sentry.
  static Future<void> captureMessage({
    SentryLevel level = SentryLevel.info,
    Map<String, dynamic>? extras,
  }) async {
    if (!_initialised) {
      debugPrint('[SentryService] captureMessage (${level.name})');
      return;
    }

    await Sentry.captureMessage(
      'app_message',
      level: level,
      withScope: (Scope scope) {
        if (extras != null && extras.isNotEmpty) {
          scope.setContexts('extras', extras);
        }
      },
    );
  }

  /// Adds a navigation/lifecycle breadcrumb: [category] and [level] only.
  /// Breadcrumb message and data are never sent (INV-SEC-045), so the API
  /// does not accept them.
  static void addBreadcrumb({
    String? category,
    SentryLevel level = SentryLevel.info,
  }) {
    if (!_initialised) return;

    Sentry.addBreadcrumb(
      Breadcrumb(
        category: category,
        level: level,
        timestamp: DateTime.now().toUtc(),
      ),
    );
  }

  /// Builds [SentryUser.data]: tenant id + comma-joined roles (FLT-9).
  @visibleForTesting
  static Map<String, dynamic>? buildUserData({
    String? tenantId,
    List<String>? roles,
  }) =>
      buildSentryUserData(tenantId: tenantId, roles: roles);

  /// Sets the authenticated user context so that Sentry events are
  /// correlated to a user: opaque [id] plus tenant id and roles only
  /// (INV-SEC-045). Call with no id on sign-out.
  static void setUser({
    String? id,
    String? tenantId,
    List<String>? roles,
  }) {
    if (!_initialised) return;
    final user = buildSentryUser(id: id, tenantId: tenantId, roles: roles);
    configureScope((Scope scope) => scope.setUser(user));
  }

  /// Returns a [NavigatorObserver] recording navigation breadcrumbs only
  /// (auto-transactions are off); mounted on the app router. Safe before [init] — uninitialised returns a no-op observer.
  static NavigatorObserver get navigatorObserver => navigatorObserverFor(
        active: _initialised || _dsn.isNotEmpty,
        hub: navigatorHub,
      );

  /// Hub the observer binds to, replaceable in tests (null = global hub).
  @visibleForTesting
  static Hub? navigatorHub;
}
