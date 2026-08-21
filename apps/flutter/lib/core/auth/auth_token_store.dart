import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

import 'sync_session_fence.dart';

// Session-token persistence, extracted from AuthNotifier as free functions so
// `auth_service.dart` stays under the 200-line Flutter cap. They hold no state
// of their own — the caller supplies the storage it wants written.

/// Persist [session]'s tokens plus the sync fencing identity.
///
/// F-008: the session user id is stored so the background-sync isolate (a
/// separate isolate with no Supabase session object) can fence its drain to
/// this user and never replay another user's ops under a stale token.
Future<void> storeAuthTokens(
  FlutterSecureStorage storage,
  Session session,
) async {
  await writeSyncSessionUserFence(storage, session.user.id);
  await storage.write(key: 'access_token', value: session.accessToken);
  await storage.write(key: 'refresh_token', value: session.refreshToken);
}

/// Drop every at-rest trace of the signed-in session.
Future<void> clearAuthTokens(FlutterSecureStorage storage) async {
  // Capture the id before deleting the sync fence; otherwise the namespaced
  // role/tenant blob cannot be addressed and stale authority survives an
  // explicit sign-out or 401 hard-out at rest.
  final userId = await storage.read(key: syncUserIdKey);
  await storage.delete(key: 'access_token');
  await storage.delete(key: 'refresh_token');
  // F-008: drop the fencing identity on logout so the background isolate
  // pauses draining until the next user signs in.
  await clearSyncSessionFence(storage);
  if (userId != null) {
    await storage.delete(key: 'auth_identity_$userId');
  }
}
