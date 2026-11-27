part of 'file_upload_service.dart';

// ── Riverpod Provider ───────────────────────────────────────────────────────────────────────────

final fileUploadServiceProvider = Provider<FileUploadService>((ref) {
  return FileUploadService(
    apiClient: ref.read(apiClientProvider),
    isOnline: () => ref.read(isOnlineProvider),
    syncQueue: ref.read(syncQueueProvider),
    // F-008: stamp queued offline uploads with the signed-in user.
    currentUserId: () => ref.read(authProvider).user?.id,
    currentTenantId: () => ref.read(authProvider).tenantId,
    // Feature 27 FR-003: offline staging follows the active release boundary.
    requireOfflineAdmission: ref.read(offlineQueueGateProvider).requireAdmitted,
  );
});
