import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'app_bootstrap.dart';
import 'app_root.dart';
import 'startup_recovery.dart';
import 'core/database/app_database.dart';
import 'core/database/database_provider.dart';
import 'core/database/local_store_recovery.dart';
import 'core/database/local_store_recovery_notice.dart';
import 'core/monitoring/error_handlers.dart';
import 'core/monitoring/sentry_service.dart';
import 'core/offline/sync_queue_drift_store.dart';
import 'core/offline/sync_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Initialise Sentry first — it wraps the entire app in its error zone so
  // that Flutter framework errors and unhandled async exceptions are captured
  // automatically. When no SENTRY_DSN is configured (local dev), SentryService
  // skips Sentry and calls appRunner directly.
  await SentryService.init(
    appRunner: () {
      // Installed before critical init so an early framework error is logged
      // by type only, never as full exception text (INV-SEC-045).
      installGlobalErrorHandlers(
        capture: (error, stack) =>
            SentryService.captureException(error, stackTrace: stack),
      );
      return startWithCriticalRecovery(
        initialize: initCritical,
        onReady: _startApplication,
      );
    },
  );
}

Future<void> _startApplication() async {
  // ── Open offline database before first frame ────────────────────────────
  final opened = await openStartupLocalStore();
  final db = opened.database;
  if (opened.recovery.noticePending) {
    runApp(
      LocalStoreRecoveryNotice(
        onAcknowledge: () async {
          await _startWithDatabase(db);
          await opened.recovery.acknowledge();
        },
      ),
    );
    return;
  }
  await _startWithDatabase(db);
}

Future<void> _startWithDatabase(AppDatabase db) async {
  // ── Initialise sync queue before first frame ───────────────────────────
  // The queue must be initialised (loading persisted operations) before the
  // widget tree accesses syncQueueProvider. This ensures Riverpod consumers
  // and the deferred SyncService share the same instance.
  // Feature 27 FR-005: allowlisted Drift records; the legacy secure-storage
  // blob is migrated once and deleted.
  final syncQueue = driftSyncQueue(db);
  await syncQueue.init();

  // ── Non-critical init deferred to after first frame ─────────────────────
  // Defer push notifications, background sync, and performance tracking so
  // that the first frame (login / dashboard) paints without waiting for
  // Firebase and WorkManager initialisation — critical on low-end Android.
  WidgetsBinding.instance.addPostFrameCallback(
    (_) => deferredInit(syncQueue, db),
  );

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
