import 'dart:io';
import 'dart:ui';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_gen/gen_l10n/app_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:window_manager/window_manager.dart';
import 'core/theme/brightpath_theme.dart';
import 'core/router/app_router.dart';
import 'core/update/update_dialog.dart';
import 'core/notifications/push_notification_service.dart';
import 'core/performance/performance_monitor.dart';
import 'core/api/api_client.dart';
import 'core/offline/sync_queue.dart';
import 'core/offline/sync_service.dart';
import 'core/desktop/tray_service.dart';
import 'core/debug/sync_debug_overlay.dart';
import 'core/offline/sync_status_banner.dart';
import 'core/monitoring/sentry_service.dart';
import 'core/database/app_database.dart';
import 'core/database/database_provider.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Initialise Sentry first — it wraps the entire app in its error zone so
  // that Flutter framework errors and unhandled async exceptions are captured
  // automatically. When no SENTRY_DSN is configured (local dev), SentryService
  // skips Sentry and calls appRunner directly.
  await SentryService.init(appRunner: () async {
    // Lock orientation to portrait on mobile — saves layout recalculation cost
    // on low-end devices. Desktop remains unrestricted.
    if (defaultTargetPlatform == TargetPlatform.android ||
        defaultTargetPlatform == TargetPlatform.iOS) {
      await SystemChrome.setPreferredOrientations([
        DeviceOrientation.portraitUp,
        DeviceOrientation.portraitDown,
      ]);
    }

    // ── Critical path — must complete before first frame ────────────────────

    // Initialize Supabase (auth only — business data goes through NestJS backend)
    await Supabase.initialize(
      url: const String.fromEnvironment('SUPABASE_URL',
          defaultValue: 'https://goyccjlekcczyyjipcqx.supabase.co'),
      anonKey: const String.fromEnvironment('SUPABASE_ANON_KEY',
          defaultValue: ''),
    );

    // Desktop window configuration (Windows / macOS / Linux)
    if (defaultTargetPlatform == TargetPlatform.windows ||
        defaultTargetPlatform == TargetPlatform.macOS ||
        defaultTargetPlatform == TargetPlatform.linux) {
      await windowManager.ensureInitialized();

      const windowOptions = WindowOptions(
        size: Size(1280, 800),
        minimumSize: Size(960, 600),
        center: true,
        title: 'BrightPath',
        titleBarStyle: TitleBarStyle.normal,
      );

      await windowManager.waitUntilReadyToShow(windowOptions, () async {
        await windowManager.show();
        await windowManager.focus();
      });
    }

    // ── Global error handlers ───────────────────────────────────────────────
    // Catch Flutter framework errors (widget build, layout, rendering) and
    // unhandled async errors from the platform dispatcher.
    // Sentry installs its own handlers inside SentryFlutter.init, but we layer
    // ours on top so that local logging and Sentry reporting both fire.
    FlutterError.onError = (FlutterErrorDetails details) {
      FlutterError.presentError(details);
      if (kReleaseMode) {
        debugPrint('Flutter error: ${details.exception}');
      }
      // Forward to Sentry (no-op when Sentry is not initialised)
      SentryService.captureException(
        details.exception,
        stackTrace: details.stack,
      );
    };
    PlatformDispatcher.instance.onError = (Object error, StackTrace stack) {
      debugPrint('Unhandled error: $error\n$stack');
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
    final syncQueue = SyncQueueManager();
    await syncQueue.init();

    // ── Non-critical init deferred to after first frame ─────────────────────
    // Defer push notifications, background sync, and performance tracking so
    // that the first frame (login / dashboard) paints without waiting for
    // Firebase and WorkManager initialisation — critical on low-end Android.
    WidgetsBinding.instance.addPostFrameCallback((_) => _deferredInit(syncQueue));

    runApp(
      ProviderScope(
        overrides: [
          appDatabaseProvider.overrideWithValue(db),
          syncQueueProvider.overrideWithValue(syncQueue),
        ],
        child: const BrightPathApp(),
      ),
    );
  });
}

/// Initialise services that are NOT required for the first rendered frame.
///
/// Called via [addPostFrameCallback], so the UI is already visible when this
/// runs. Failures here are logged and swallowed — they must never crash the app.
///
/// [syncQueue] is the same initialised instance passed to ProviderScope so
/// that the deferred SyncService and Riverpod consumers share one queue.
Future<void> _deferredInit(SyncQueueManager syncQueue) async {
  // Sync service — start the 30-second periodic flush using the shared queue
  // instance that was already initialised and injected into ProviderScope.
  try {
    final syncService = SyncService(
      api: ApiClient(),
      queue: syncQueue,
    );
    syncService.startPeriodicSync();
  } catch (e) {
    debugPrint('[Startup] Sync service init failed (non-fatal): $e');
  }

  // Push notifications — Firebase adds ~100 ms to startup on Galaxy A03.
  try {
    await PushNotificationService.initialize();
    await PushNotificationService.registerToken(ApiClient());
  } catch (e) {
    debugPrint('[Startup] Push notification init failed (non-fatal): $e');
  }

  // Desktop: system tray icon + minimize-to-tray on close
  if (Platform.isWindows || Platform.isMacOS || Platform.isLinux) {
    try {
      await TrayService.instance.initialize(
        onSyncRequested: () => SyncService(api: ApiClient(), queue: syncQueue).processQueue(),
      );
      windowManager.addListener(TrayWindowListener());
      await windowManager.setPreventClose(true);
    } catch (e) {
      debugPrint('[Startup] Tray init failed (non-fatal): $e');
    }
  }

  // Performance frame tracking — debug/profile only, no-op in release.
  if (!kReleaseMode) {
    PerformanceMonitor.instance.attachFrameTracking();
  }
}

class BrightPathApp extends ConsumerWidget {
  const BrightPathApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);

    // Wrap the app with the performance HUD in debug/profile mode.
    // In release mode PerformanceHud is a transparent passthrough.
    return MaterialApp.router(
      title: 'BrightPath',
      theme: BrightPathTheme.light,
      darkTheme: BrightPathTheme.dark,
      themeMode: ThemeMode.system,
      routerConfig: router,
      debugShowCheckedModeBanner: false,
      // ── Localization ─────────────────────────────────────────────────────
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      supportedLocales: AppLocalizations.supportedLocales,
      // Use system locale; falls back to English if unsupported.
      // To override with a user preference, replace null with a stored Locale.
      // Layer order (innermost → outermost):
      //   UpdateGate → blocks navigation until update check passes.
      //   PerformanceHud → debug-only overlay; transparent passthrough in release.
      builder: (context, child) {
        final gated = UpdateGate(child: child ?? const SizedBox.shrink());
        // Production sync failure banner — shown when operations permanently fail
        final withBanner = SyncStatusBanner(child: gated);
        final withPerf = PerformanceHud(child: withBanner);
        // Debug sync overlay — only visible in debug builds
        return kDebugMode ? SyncDebugOverlay(child: withPerf) : withPerf;
      },
    );
  }
}
