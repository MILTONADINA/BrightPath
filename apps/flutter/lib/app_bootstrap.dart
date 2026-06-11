import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:window_manager/window_manager.dart';
import 'core/api/api_client.dart';
import 'core/desktop/tray_service.dart';
import 'core/notifications/push_notification_service.dart';
import 'core/offline/sync_queue.dart';
import 'core/offline/sync_service.dart';
import 'core/offline/background_sync.dart';
import 'core/performance/performance_monitor.dart';

/// Critical initialization that must complete before the first frame is
/// rendered. Keeps main.dart small by centralising the Supabase and window
/// boot-up sequence.
Future<void> initCritical() async {
  // Lock orientation to portrait on mobile — saves layout recalculation cost
  // on low-end devices. Desktop remains unrestricted.
  if (defaultTargetPlatform == TargetPlatform.android ||
      defaultTargetPlatform == TargetPlatform.iOS) {
    await SystemChrome.setPreferredOrientations([
      DeviceOrientation.portraitUp,
      DeviceOrientation.portraitDown,
    ]);
  }

  // Initialize Supabase (auth only — business data goes through NestJS backend)
  await Supabase.initialize(
    url: const String.fromEnvironment(
      'SUPABASE_URL',
      defaultValue: 'https://goyccjlekcczyyjipcqx.supabase.co',
    ),
    // F-056: anonKey is deprecated in supabase_flutter; publishableKey is the
    // replacement (same value source — the project's publishable/anon key).
    publishableKey:
        const String.fromEnvironment('SUPABASE_ANON_KEY', defaultValue: ''),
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
}

/// Initialise services that are NOT required for the first rendered frame.
///
/// Called via [addPostFrameCallback], so the UI is already visible when this
/// runs. Failures here are logged and swallowed — they must never crash the app.
///
/// [syncQueue] is the same initialised instance passed to ProviderScope so
/// that the deferred SyncService and Riverpod consumers share one queue.
Future<void> deferredInit(SyncQueueManager syncQueue) async {
  // F-008: fence the foreground drain to the signed-in user. Reading the
  // Supabase session id directly (no Riverpod container here) means the 30s
  // timer is a no-op while signed out — a post-logout 401 cannot burn ops to
  // failed, and a second user on a shared device cannot replay the previous
  // user's ops under their own JWT.
  String? currentUserId() =>
      Supabase.instance.client.auth.currentSession?.user.id;

  // Sync service — start the 30-second periodic flush using the shared queue
  // instance that was already initialised and injected into ProviderScope.
  try {
    final syncService = SyncService(
      api: ApiClient(),
      queue: syncQueue,
      currentUserId: currentUserId,
    );
    syncService.startPeriodicSync();
  } catch (e) {
    debugPrint('[Startup] Sync service init failed (non-fatal): $e');
  }

  // Background sync — a WorkManager periodic task flushes the offline queue even
  // when the app is backgrounded or killed (mobile only; desktop uses the tray
  // sync below). The foreground 30s timer above covers the in-use case.
  if (Platform.isAndroid || Platform.isIOS) {
    try {
      await registerBackgroundSync();
    } catch (e) {
      debugPrint(
        '[Startup] Background sync registration failed (non-fatal): $e',
      );
    }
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
        onSyncRequested: () => SyncService(
          api: ApiClient(),
          queue: syncQueue,
          currentUserId: currentUserId,
        ).processQueue(),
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
