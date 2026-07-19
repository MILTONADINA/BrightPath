import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:window_manager/window_manager.dart';
import 'core/api/api_client.dart';
import 'core/auth/secure_supabase_local_storage.dart';
import 'core/desktop/tray_service.dart';
import 'core/notifications/push_notification_service.dart';
import 'core/offline/sync_queue.dart';
import 'core/offline/sync_service.dart';
import 'core/offline/background_sync.dart';
import 'core/performance/performance_monitor.dart';
import 'core/services/file_upload_service.dart';

/// R6-02: builds the `file_uploads` replay for SyncService instances created
/// outside the Riverpod scope (deferred startup + desktop tray). Without it,
/// `SyncService._executeOperation` null-crashes on `_uploadReplay!` for a queued
/// `file_uploads` op, which `processQueue` burns to permanent `failed` — silently
/// dropping the attachment despite the "will retry when connected" promise.
///
/// [FileUploadService.replayQueued] runs the real 3-step presigned protocol
/// directly and never consults `isOnline`, so a constant-online provider is
/// correct here (mirrors `background_sync.dart`'s `_backgroundUploadReplay`).
@visibleForTesting
FileUploadReplay bootstrapUploadReplay(ApiClient api, SyncQueueManager queue) {
  final service = FileUploadService(
    apiClient: api,
    isOnline: () => true,
    syncQueue: queue,
  );
  return service.replayQueued;
}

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
  const supabaseUrl = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: 'https://goyccjlekcczyyjipcqx.supabase.co',
  );
  await Supabase.initialize(
    url: supabaseUrl,
    // F-056: anonKey is deprecated in supabase_flutter; publishableKey is the
    // replacement (same value source — the project's publishable/anon key).
    publishableKey:
        const String.fromEnvironment('SUPABASE_ANON_KEY', defaultValue: ''),
    // Persist the session (incl. the long-lived refresh_token) in the
    // hardware-backed keystore, not plaintext shared_prefs XML. The default
    // SharedPreferencesLocalStorage leaves the refresh token readable on rooted
    // devices / adb backups / FS-reading malware — a silent-takeover vector.
    authOptions: FlutterAuthClientOptions(
      localStorage: SecureSupabaseLocalStorage(
        // Mirror supabase_flutter's default key so any pre-existing plaintext
        // session is found and migrated into the keystore on first run.
        persistSessionKey:
            'sb-${Uri.parse(supabaseUrl).host.split('.').first}-auth-token',
      ),
    ),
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
    final api = ApiClient();
    final syncService = SyncService(
      api: api,
      queue: syncQueue,
      currentUserId: currentUserId,
      // R6-02: wire the upload replay so a queued `file_uploads` op replays the
      // real presigned protocol instead of null-crashing on `_uploadReplay!`
      // and being burned to permanent `failed` by this foreground drain.
      uploadReplay: bootstrapUploadReplay(api, syncQueue),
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
        // R6-02: route the tray "Sync now" through runQueueFlush so the
        // SyncService is built WITH an upload replay (runQueueFlush wires one
        // when omitted). Constructing a bare SyncService here dropped the
        // replay, so a queued `file_uploads` op null-crashed and was burned to
        // permanent `failed` on every manual sync.
        onSyncRequested: () => runQueueFlush(
          api: ApiClient(),
          queue: syncQueue,
          currentUserId: currentUserId,
        ),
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
