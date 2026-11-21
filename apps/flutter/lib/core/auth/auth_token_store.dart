import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

import 'native_session_authority.dart';
import 'sync_session_fence.dart';

// Session hand-off and teardown, extracted from AuthNotifier as free functions
// so `auth_service.dart` stays under the 200-line Flutter cap.
//
// FR-022: these functions no longer write any token. Provider credential
// custody belongs to the single NativeSessionAuthority; the provider SDK
// persists the refresh-only representation through the one secure adapter.

/// Record the sync fencing identity and hand [session] to the authority.
///
/// F-008: the session user id is stored so the background-sync isolate (a
/// separate isolate with no Supabase session object) can fence its drain to
/// this user and never replay another user's ops under a stale credential.
/// The id is an identifier, not a credential.
Future<void> storeAuthTokens(
  FlutterSecureStorage storage,
  Session session,
) async {
  await writeSyncSessionUserFence(storage, session.user.id);
  final authority = NativeSessionAuthority.forStorage(storage);
  // Memory only (FR-023); never a second durable copy (FR-022).
  authority.adoptSession(session);
  await authority.retireLegacyCredentials();
}

/// Drop every at-rest trace of the signed-in session.
Future<void> clearAuthTokens(FlutterSecureStorage storage) async {
  // Capture the id before deleting the sync fence; otherwise the namespaced
  // role/tenant blob cannot be addressed and stale authority survives an
  // explicit sign-out or 401 hard-out at rest.
  final userId = await storage.read(key: syncUserIdKey);
  await NativeSessionAuthority.forStorage(storage).clear();
  // F-008: drop the fencing identity on logout so the background isolate
  // pauses draining until the next user signs in.
  await clearSyncSessionFence(storage);
  if (userId != null) {
    await storage.delete(key: '$authIdentityKeyPrefix$userId');
  }
}

const authIdentityKeyPrefix = 'auth_identity_';

/// ADR-012 7.1: explicit logout deletes EVERY identity blob by prefix, not
/// only the one addressed by the sync fence (another principal's blob, or one
/// orphaned by a lost fence, must not survive on a shared device).
Future<void> purgeAuthIdentityByPrefix(FlutterSecureStorage storage) async {
  // Snapshot the keys: deleting while iterating the returned map is unsafe.
  final keys = (await storage.readAll())
      .keys
      .where((k) => k.startsWith(authIdentityKeyPrefix))
      .toList();
  for (final key in keys) {
    await storage.delete(key: key);
  }
}
