import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../auth/sync_session_fence.dart';

/// Tears down local authentication after a TERMINAL authorization failure.
///
/// Extracted from AuthInterceptor so both terminal paths share one
/// implementation (the interceptor is at its 200-line budget):
///   * no usable refresh credential remains or the provider explicitly rejects it;
///   * refresh SUCCEEDED and the retried response explicitly identifies the
///     identity as revoked, locked, suspended, archived, or disabled.
///
/// Clearing matters beyond the token. This app is offline-first, so a revoked
/// user who stays "signed in" locally keeps their roles and their cached
/// roster, grade, timetable and clinic data readable on the device.
///
/// The sync session fence goes too: the WorkManager isolate keys its drain off
/// that durable scope, and leaving it behind burns queued work against repeated
/// unauthenticated 401s until every operation is permanently failed.
///
/// SDK sign-out is best-effort — `Supabase.instance` is not initialized in a
/// background isolate, where the local clear alone is sufficient.
Future<void> clearLocalAuthSession(FlutterSecureStorage storage) async {
  await storage.delete(key: 'access_token');
  await storage.delete(key: 'refresh_token');
  await clearSyncSessionFence(storage);
  try {
    await Supabase.instance.client.auth.signOut();
  } catch (_) {
    // Supabase not initialized in this isolate — the local clear suffices.
  }
}
