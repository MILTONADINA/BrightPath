import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'app_bootstrap_replays.dart';
import 'core/api/api_client.dart';
import 'core/auth/app_secure_storage.dart';
import 'core/auth/install_marker.dart';
import 'core/auth/native_custody_activation.dart';
import 'core/auth/native_session_authority.dart';
import 'core/auth/native_session_bootstrap.dart';
import 'core/auth/refresh_only_session.dart';
import 'core/auth/supabase_build_config.dart';
import 'core/auth/sync_session_fence.dart';
import 'core/database/app_database.dart';
import 'core/notifications/push_notification_service.dart';
import 'core/offline/intent/intent_session_dispatcher.dart';
import 'core/offline/sync_queue.dart';
import 'core/offline/background_sync.dart';
import 'core/performance/performance_monitor.dart';
import 'offline/envelope_bootstrap.dart';

// Keep the testing/public import surface after extracting standalone replays.
export 'app_bootstrap_replays.dart'
    show
        bootstrapMessageReplay,
        bootstrapStartupSyncService,
        bootstrapUploadReplay;

/// Critical initialization that must complete before the first frame is
/// rendered. Keeps main.dart small by centralising the Supabase boot-up
/// sequence.
Future<void> initCritical() async {
  markSyncSessionFenceHydrating();
  bootstrapOfflineEnvelopes(); // feature 39 FR-001: admitted envelopes only
  // Lock orientation to portrait on supported mobile targets — saves layout
  // recalculation cost on low-end devices.
  if (defaultTargetPlatform == TargetPlatform.android ||
      defaultTargetPlatform == TargetPlatform.iOS) {
    await SystemChrome.setPreferredOrientations([
      DeviceOrientation.portraitUp,
      DeviceOrientation.portraitDown,
    ]);
  }

  // Initialize Supabase (auth only — business data goes through NestJS backend)
  validateSupabaseBuildConfig(
    url: supabaseBuildUrl,
    publishableKey: supabaseBuildPublishableKey,
  );
  // FR-022: the single native session authority owns the one secure adapter.
  final sessionStorage = NativeSessionAuthority.instance.localStorage();
  // ADR-012 section 3 (F9): a missing install marker means fresh install or
  // reinstall. iOS Keychain items survive an uninstall, so every leftover
  // entry (credential, identity, fence, quarantine, database key, revocation
  // capability) is deleted BEFORE Auth is admitted. A purge that throws keeps
  // the app unadmitted so the next launch retries instead of signing in over
  // a previous principal's custody.
  await admitAuthAfterReinstallPurge(
    storage: appSecureStorage,
    marker: SandboxInstallMarker(getApplicationSupportDirectory),
    admitAuth: () async {
      // Finish migration before the SDK constructs a client or reads
      // credentials (INV-SEC-024) — also when the kill switch hands the SDK
      // memory only. Its second initialize call is idempotent after this
      // successful preflight.
      await sessionStorage.initialize();
      final keyHardware = await bootKeyHardwareLevel(
        NativeCustodyActivation.current,
        NativeSessionAuthority.instance.sdkBridge.keyHardwareLevel,
      );
      try {
        await Supabase.initialize(
          url: supabaseBuildUrl,
          // F-056: anonKey is deprecated in supabase_flutter; publishableKey is
          // the replacement (same value source — the project's publishable/anon
          // key).
          publishableKey: supabaseBuildPublishableKey,
          // F4 / ADR-012 4.5: no approved custody profile -> SDK memory only.
          // Backup and device-compromise properties still need device evidence.
          authOptions: nativeAuthClientOptions(
            activation: NativeCustodyActivation.current,
            keyHardware: keyHardware,
            secureAdapter: sessionStorage,
            reportStore: NativeSessionAuthority
                .instance.sdkBridge.sdkStartedOnSecureStore,
          ),
        );
      } catch (_) {
        // SDK initialization marks its singleton initialized before storage
        // reads. Retrying must not silently reuse a partially initialized
        // client.
        await Supabase.instance.dispose();
        rethrow;
      }
    },
  );
}

/// Initialise services that are NOT required for the first rendered frame.
///
/// Called via [addPostFrameCallback], so the UI is already visible when this
/// runs. Failures here are logged and swallowed — they must never crash the app.
///
/// [syncQueue] is the same initialised instance passed to ProviderScope so
/// that the deferred SyncService and Riverpod consumers share one queue.
Future<void> deferredInit(
  SyncQueueManager syncQueue,
  AppDatabase database,
) async {
  // F-008: fence the foreground drain to the signed-in user AND hydrated
  // tenant. The in-isolate tenant mirror changes with AuthNotifier, so a direct
  // account/tenant replacement cannot replay old-school work under the new JWT.
  String? currentUserId() =>
      Supabase.instance.client.auth.currentSession?.user.id;
  String? currentTenantId() => SyncSessionFence.tenantId;

  // Sync service — start the 30-second periodic flush using the shared queue
  // instance that was already initialised and injected into ProviderScope.
  try {
    final api = ApiClient();
    // ADR-012 section 6 / F7: the startup foreground drain is fenced on the
    // session generation, so a 30-second timer firing after a re-login never
    // dispatches work captured under the earlier generation.
    final syncService = bootstrapStartupSyncService(
      api: api,
      queue: syncQueue,
      currentUserId: currentUserId,
      currentTenantId: currentTenantId,
      intentDispatcher: sessionIntentDispatcher(
        database: database,
        dio: api.dio,
        partition: sessionFencePartition,
        generation: () => persistedSessionGeneration(),
      ),
    );
    syncService.startPeriodicSync();
  } catch (e) {
    debugPrint('[Startup] Sync service init failed (non-fatal): $e');
  }

  // Background sync — a WorkManager periodic task flushes the offline queue
  // even when the app is backgrounded or killed. The foreground 30s timer above
  // covers the in-use case.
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

  // Performance frame tracking — debug/profile only, no-op in release.
  if (!kReleaseMode) {
    PerformanceMonitor.instance.attachFrameTracking();
  }
}
