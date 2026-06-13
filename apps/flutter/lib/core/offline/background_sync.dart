import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:workmanager/workmanager.dart';

import '../api/api_client.dart';
import '../auth/auth_service.dart';
import '../services/file_upload_service.dart';
import 'sync_queue.dart';
import 'sync_service.dart';

/// Unique name + tag for the periodic background-sync task.
const backgroundSyncTaskName = 'brightpath.backgroundSync';
const backgroundSyncTaskTag = 'brightpath-sync';

/// Flushes the offline queue once. Pure and dependency-injected so it can be
/// unit-tested and reused by both the foreground [SyncService] and the
/// background isolate. Returns the number of operations processed.
///
/// R6-02: the [SyncService] MUST be built with an [uploadReplay] so queued
/// `file_uploads` ops are replayed via the real presigned protocol instead of
/// null-crashing on `_uploadReplay!` and being burned to permanent `failed`.
/// When [uploadReplay] is omitted, one is built here from [api]/[queue] (the
/// background isolate has no Riverpod scope), mirroring the foreground wiring.
Future<int> runQueueFlush({
  required ApiClient api,
  required SyncQueueManager queue,
  CurrentUserIdProvider? currentUserId,
  FileUploadReplay? uploadReplay,
}) async {
  await queue.init();
  if (queue.pendingCount == 0) return 0;
  final service = SyncService(
    api: api,
    queue: queue,
    currentUserId: currentUserId,
    uploadReplay: uploadReplay ?? _backgroundUploadReplay(api, queue),
  );
  return service.processQueue();
}

/// Builds an upload replay for the background isolate (no ProviderScope). The
/// background task runs under a `NetworkType.connected` constraint and
/// [FileUploadService.replayQueued] performs the upload directly (it never
/// consults `isOnline`), so a constant-online provider is correct here.
FileUploadReplay _backgroundUploadReplay(
  ApiClient api,
  SyncQueueManager queue,
) {
  final service = FileUploadService(
    apiClient: api,
    isOnline: () => true,
    syncQueue: queue,
  );
  return service.replayQueued;
}

/// WorkManager entry point. Runs in a background isolate when the OS fires the
/// periodic task — even while the app is killed — so offline writes still sync
/// without the user reopening the app. Builds a storage-backed [ApiClient] (JWT
/// read from secure storage by the auth interceptor) and [SyncQueueManager],
/// then flushes. Never throws: a failure simply leaves the ops queued for the
/// next period.
@pragma('vm:entry-point')
void syncCallbackDispatcher() {
  Workmanager().executeTask((task, inputData) async {
    try {
      const storage = FlutterSecureStorage();
      // F-008: fence the background drain to the user whose session is current
      // in secure storage. Signed out → no key → drain paused.
      final userId = await storage.read(key: syncUserIdKey);
      await runQueueFlush(
        api: ApiClient(storage: storage),
        queue: SyncQueueManager(storage: storage),
        currentUserId: () => userId,
      );
      return true;
    } catch (e) {
      debugPrint('[background-sync] flush failed: $e');
      // Return true so WorkManager keeps the periodic schedule rather than
      // backing off; the ops remain queued and retry next period.
      return true;
    }
  });
}

/// Initializes WorkManager and registers the periodic background sync (~15 min,
/// the Android minimum), constrained to run only when connected. Call once at
/// startup, deferred after the first frame. Safe to call repeatedly
/// (ExistingPeriodicWorkPolicy.keep). On platforms/builds without WorkManager
/// support this is a best-effort no-op (errors are swallowed).
Future<void> registerBackgroundSync({Workmanager? workmanager}) async {
  final wm = workmanager ?? Workmanager();
  try {
    await wm.initialize(syncCallbackDispatcher);
    await wm.registerPeriodicTask(
      backgroundSyncTaskName,
      backgroundSyncTaskName,
      tag: backgroundSyncTaskTag,
      frequency: const Duration(minutes: 15),
      constraints: Constraints(networkType: NetworkType.connected),
      existingWorkPolicy: ExistingPeriodicWorkPolicy.keep,
    );
  } catch (e) {
    debugPrint('[background-sync] registration skipped: $e');
  }
}
