import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_privacy.dart';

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
  }) async {
    final state =
        resolveSentryInitState(dsn: _dsn, isReleaseBuild: kReleaseMode);
    lastInitState = state;
    if (state != SentryInitState.enabled) {
      debugPrint(sentryInitMessage(state));
      await appRunner();
      return;
    }

    await SentryFlutter.init(
      (SentryFlutterOptions options) {
        options.dsn = _dsn;
        options.environment = _environment;

        // Sample 20 % of transactions in production, 100 % in dev/staging.
        options.tracesSampleRate = _environment == 'production' ? 0.2 : 1.0;

        // No screenshots / view tree / default PII (INV-SEC-035).
        applySentryPrivacyOptions(options);

        options.enableAutoPerformanceTracing = true;
        options.enableUserInteractionTracing = true;

        // Verbose SDK logging only outside production.
        options.debug = _environment != 'production';
        options.beforeSend = (SentryEvent e, Hint h) =>
            filterSentryEvent(e, dropAll: kDebugMode || kProfileMode);
      },
      appRunner: appRunner,
    );

    _initialised = true;
    debugPrint('[SentryService] Initialised (env=$_environment)');
  }

  /// Last resolved init state (null before [init]); exposed for tests.
  @visibleForTesting
  static SentryInitState? lastInitState;

  /// Captures an exception together with optional structured [extras]. Safe
  /// to call when Sentry is not initialised — falls back to [debugPrint].
  static Future<void> captureException(
    dynamic exception, {
    StackTrace? stackTrace,
    Map<String, dynamic>? extras,
    String? screenName,
  }) async {
    debugPrint('[SentryService] captureException: $exception');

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

  /// Records a non-fatal message (info / warning level).
  static Future<void> captureMessage(
    String message, {
    SentryLevel level = SentryLevel.info,
    Map<String, dynamic>? extras,
  }) async {
    if (!_initialised) {
      debugPrint('[SentryService] captureMessage ($level): $message');
      return;
    }

    await Sentry.captureMessage(
      message,
      level: level,
      withScope: (Scope scope) {
        if (extras != null && extras.isNotEmpty) {
          scope.setContexts('extras', extras);
        }
      },
    );
  }

  /// Adds a manual breadcrumb for tracing user flows.
  static void addBreadcrumb({
    required String message,
    String? category,
    Map<String, dynamic>? data,
    SentryLevel level = SentryLevel.info,
  }) {
    if (!_initialised) return;

    Sentry.addBreadcrumb(
      Breadcrumb(
        message: message,
        category: category,
        data: data ?? {},
        level: level,
        timestamp: DateTime.now().toUtc(),
      ),
    );
  }

  /// Builds [SentryUser.data]: tenant id + comma-joined roles (FLT-9 —
  /// lets crash triage segment by role: teacher vs nurse vs security).
  @visibleForTesting
  static Map<String, dynamic>? buildUserData({
    String? tenantId,
    List<String>? roles,
  }) {
    final data = <String, dynamic>{
      if (tenantId != null) 'tenant_id': tenantId,
      if (roles != null && roles.isNotEmpty) 'roles': roles.join(','),
    };
    return data.isEmpty ? null : data;
  }

  /// Sets the authenticated user context so that Sentry events are
  /// correlated to a user. Call with `null` on sign-out.
  static void setUser({
    String? id,
    String? email,
    String? tenantId,
    List<String>? roles,
  }) {
    if (!_initialised) return;

    // `email` is accepted for call-site compatibility but never sent
    // (INV-SEC-035: opaque id only).
    Sentry.configureScope((Scope scope) {
      if (id == null) {
        scope.setUser(null);
        return;
      }
      scope.setUser(
        SentryUser(
          id: id,
          data: buildUserData(tenantId: tenantId, roles: roles),
        ),
      );
    });
  }

  /// Returns a [NavigatorObserver] recording navigation breadcrumbs and
  /// spans. Safe before [init] — uninitialised returns a no-op observer.
  static NavigatorObserver get navigatorObserver =>
      _initialised || _dsn.isNotEmpty
          ? SentryNavigatorObserver()
          : NavigatorObserver();
}
