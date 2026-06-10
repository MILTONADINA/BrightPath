import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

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
    if (_dsn.isEmpty) {
      debugPrint('[SentryService] No SENTRY_DSN configured — crash reporting '
          'disabled. Set --dart-define=SENTRY_DSN=... to enable.');
      await appRunner();
      return;
    }

    await SentryFlutter.init(
      (SentryFlutterOptions options) {
        options.dsn = _dsn;
        options.environment = _environment;

        // Sample 20 % of transactions in production, 100 % in dev/staging.
        options.tracesSampleRate = _environment == 'production' ? 0.2 : 1.0;

        // Attach device/OS info and screenshots in crash context.
        options.attachScreenshot = true;
        // ignore: experimental_member_use
        options.attachViewHierarchy = true;

        options.enableAutoPerformanceTracing = true;
        options.enableUserInteractionTracing = true;

        // Strip PII (no IPs); verbose SDK logging only outside production.
        options.sendDefaultPii = false;
        options.debug = _environment != 'production';
        options.beforeSend = _beforeSend;
      },
      appRunner: appRunner,
    );

    _initialised = true;
    debugPrint('[SentryService] Initialised (env=$_environment)');
  }

  /// Pre-send filter: return `null` to drop the event, else send it.
  static SentryEvent? _beforeSend(SentryEvent event, Hint hint) {
    // Never send events in debug/profile builds — they pollute dashboards.
    if (kDebugMode || kProfileMode) return null;

    // Drop network-connectivity errors that are not actionable.
    final throwable = event.throwable;
    if (throwable != null) {
      final message = throwable.toString().toLowerCase();
      if (message.contains('socketexception') ||
          message.contains('connection refused') ||
          message.contains('network is unreachable')) {
        return null;
      }
    }

    return event;
  }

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

    Sentry.configureScope((Scope scope) {
      if (id == null) {
        scope.setUser(null);
        return;
      }
      scope.setUser(
        SentryUser(
          id: id,
          email: email,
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
