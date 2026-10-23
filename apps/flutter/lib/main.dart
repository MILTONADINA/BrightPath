import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'app_bootstrap.dart';
import 'app_root.dart';
import 'startup_recovery.dart';
import 'core/database/app_database.dart';
import 'core/database/database_provider.dart';
import 'core/monitoring/sentry_scrub_fields.dart';
import 'core/monitoring/sentry_service.dart';
import 'core/offline/sync_queue.dart';
import 'core/offline/sync_queue_lock.dart';
import 'core/offline/sync_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Initialise Sentry first — it wraps the entire app in its error zone so
  // that Flutter framework errors and unhandled async exceptions are captured
  // automatically. When no SENTRY_DSN is configured (local dev), SentryService
  // skips Sentry and calls appRunner directly.
  await SentryService.init(
    appRunner: () => startWithCriticalRecovery(
      initialize: initCritical,
      onReady: _startApplication,
    ),
  );
}

Future<void> _startApplication() async {
  // ── Global error handlers ───────────────────────────────────────────────
  // Catch Flutter framework errors (widget build, layout, rendering) and
  // unhandled async errors from the platform dispatcher.
  // Sentry installs its own handlers inside SentryFlutter.init, but we layer
  // ours on top so that local logging and Sentry reporting both fire.
  FlutterError.onError = (FlutterErrorDetails details) {
    // presentError prints the full exception text to the device log, which
    // is not private: release builds log the type only (INV-SEC-038).
    if (kReleaseMode) {
      debugPrint('Flutter error: ${sentryLogLabel(details.exception)}');
    } else {
      FlutterError.presentError(details);
    }
    // Forward to Sentry (no-op when Sentry is not initialised)
    SentryService.captureException(
      details.exception,
      stackTrace: details.stack,
    );
  };
  PlatformDispatcher.instance.onError = (Object error, StackTrace stack) {
    debugPrint('Unhandled error: ${sentryLogLabel(error)}\n$stack');
    // Forward to Sentry (no-op when Sentry is not initialised)
    SentryService.captureException(error, stackTrace: stack);
    return true;
  };

  // ── Open offline database before first frame ────────────────────────────
  final db = await AppDatabase.open();

  // ── Initialise sync queue before first frame ───────────────────────────
  // The queue must be initialised (loading persisted operations) before the
  // widget tree accesses syncQueueProvider. This ensures Riverpod consumers
  // and the deferred SyncService share the same instance.
  final syncQueue = SyncQueueManager(lock: SyncQueueLock(database: db));
  await syncQueue.init();

  // ── Non-critical init deferred to after first frame ─────────────────────
  // Defer push notifications, background sync, and performance tracking so
  // that the first frame (login / dashboard) paints without waiting for
  // Firebase and WorkManager initialisation — critical on low-end Android.
  WidgetsBinding.instance.addPostFrameCallback((_) => deferredInit(syncQueue));

  runApp(
    ProviderScope(
      overrides: [
        appDatabaseProvider.overrideWithValue(db),
        syncQueueProvider.overrideWithValue(syncQueue),
      ],
      child: const BrightPathApp(),
    ),
  );
}
