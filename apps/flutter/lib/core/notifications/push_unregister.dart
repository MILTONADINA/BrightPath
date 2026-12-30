import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_client.dart';
import 'push_provider_admission.dart';

/// Unregister the FCM device token from the backend on LOGOUT.
///
/// R48 (cross-user push leak): the FCM registration token is bound to the app
/// INSTALL, not the session, so without this the backend keeps it under user A's
/// device-tokens after A logs out — A's grade/fee/absence pushes (PII) keep
/// landing on the shared device, and when user B signs in the same token is
/// registered under B too, so A-targeted pushes reach B. Must run BEFORE the
/// Supabase sign-out clears the bearer, or the DELETE would 401. Best-effort:
/// never block logout. Also deletes the FCM token so the next user gets a fresh
/// one rather than inheriting A's.
///
/// ADR-012 D1: without an admitted push provider no token was ever issued, and
/// touching FirebaseMessaging would start Firebase Installations, so it is inert.
Future<void> unregisterPushToken(Ref ref) async {
  if (!PushProviderGate.admitted) return;
  try {
    final token = await FirebaseMessaging.instance.getToken();
    if (token != null) {
      final api = ref.read(apiClientProvider);
      await api.delete<void>('/notifications/device-token',
          data: {'token': token},);
    }
    await FirebaseMessaging.instance.deleteToken();
  } catch (e) {
    debugPrint('[Auth] Push token unregister failed (non-fatal): $e');
  }
}
