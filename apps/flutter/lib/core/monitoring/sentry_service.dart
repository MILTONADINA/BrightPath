import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

/// Centralised Sentry integration for BrightPath.
///
/// Wraps [SentryFlutter.init] with project-specific configuration and provides
/// convenience methods for capturing exceptions with structured context.
///
/// If no DSN is configured (common in local dev), all Sentry calls degrade
/// gracefully to [debugPrint] — the app never crashes due to missing telemetry.
class SentryService {
  SentryService._();

  /// Whether Sentry was successfully initialised with a valid DSN.
  static bool _initialised = false;

  /// True once [init] has completed successfully with a real DSN.
  static bool get isInitialised => _initialised;

  /// The DSN used for this session, read from compile-time env.
  static const String _dsn = String.fromEnvironment('SENTRY_DSN');

  /// Application environment, defaults to 'development'.
  static const String _environment = String.fromEnvironment(
    'SENTRY_ENVIRONMENT',
    defaultValue: 'development',
  );

  /// Initialises Sentry and runs [appRunner] inside the Sentry error zone.
  ///
  /// Must be called instead of [runApp] so that Sentry can install its own
  /// [FlutterError.onError] and [PlatformDispatcher.instance.onError] handlers.
  ///
  /// If the DSN is empty, Sentry is skipped and [appRunner] is called directly.
  static Future<void> init({required FutureOr<void> Function() appRunner}) async {
    if (_dsn.isEmpty) {
      debugPrint(
        '[SentryService] No SENTRY_DSN configured — '
        'crash reporting disabled. Set --dart-define=SENTRY_DSN=... to enable.',
      );
      await appRunner();
      return;
    }

    await SentryFlutter.init(
      (SentryFlutterOptions options) {
        options.dsn = _dsn;
        options.environment = _environment;

        // Sample 20 % of transactions in production, 100 % in dev/staging.
        options.tracesSampleRate =
            _environment == 'production' ? 0.2 : 1.0;

        // Attach device/OS info and screenshots in crash context.
        options.attachScreenshot = true;
        // ignore: experimental_member_use
        options.attachViewHierarchy = true;

        // Send user-interaction breadcrumbs (button taps, navigation).
        options.enableAutoPerformanceTracing = true;
        options.enableUserInteractionTracing = true;

        // Strip PII: don't send IP addresses.
        options.sendDefaultPii = false;

        // Debug mode only outside production so we can see what's sent.
        options.debug = _environment != 'production';

        // Before-send callback — drop events we don't want to report.
        options.beforeSend = _beforeSend;
      },
      appRunner: appRunner,
    );

    _initialised = true;
    debugPrint(
      '[SentryService] Initialised (env=$_environment, '
      'tracesSampleRate=${_environment == 'production' ? 0.2 : 1.0})',
    );
  }

  /// Pre-send filter. Return `null` to drop the event, or the (possibly
  /// modified) event to send it.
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

  // ─── Convenience capture methods ──────────────────────────────────────

  /// Captures an exception together with optional structured [extras].
  ///
  /// Safe to call even when Sentry is not initialised — falls back to
  /// [debugPrint].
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

    Sentry.addBreadcrumb(Breadcrumb(
      message: message,
      category: category,
      data: data ?? {},
      level: level,
      timestamp: DateTime.now().toUtc(),
    ),);
  }

  /// Sets the authenticated user context so that Sentry events are
  /// correlated to a user. Call with `null` on sign-out.
  static void setUser({String? id, String? email, String? tenantId}) {
    if (!_initialised) return;

    Sentry.configureScope((Scope scope) {
      if (id == null) {
        scope.setUser(null);
        return;
      }
      scope.setUser(SentryUser(
        id: id,
        email: email,
        data: tenantId != null ? {'tenant_id': tenantId} : null,
      ),);
    });
  }

  /// Returns a [NavigatorObserver] that automatically records navigation
  /// breadcrumbs and transaction spans.  Safe to call before [init] — if
  /// Sentry is not initialised, returns a no-op observer.
  static NavigatorObserver get navigatorObserver =>
      _initialised || _dsn.isNotEmpty
          ? SentryNavigatorObserver()
          : NavigatorObserver();
}
