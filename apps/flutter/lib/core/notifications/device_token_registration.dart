import '../api/api_client.dart';

/// Registers this install's FCM token with the backend through the ONE
/// authenticated NestJS transport (`POST /notifications/device-token`).
///
/// Feature 42 FR-015 (BP-SESSION-REVOKE-001): device registration is a
/// protected call, not a local claim. The request therefore carries only what
/// the native session authority currently issues. After a revocation is
/// observed the authority issues nothing, the backend denies the registration
/// and this future fails — the device must never be reported as registered
/// under a session that no longer exists.
///
/// Extracted from [PushNotificationService.registerToken] so the protected
/// boundary can be exercised without a Firebase host platform, and so both the
/// initial registration and the `onTokenRefresh` re-registration go through
/// exactly one implementation.
Future<void> registerDeviceToken(
  ApiClient api, {
  required String token,
  required String platform,
}) => api.post<void>(
  '/notifications/device-token',
  data: {'token': token, 'platform': platform},
);
