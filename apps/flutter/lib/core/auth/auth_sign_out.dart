import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path_provider/path_provider.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Supabase;

import '../../features/attendance/screens/attendance_list_screen.dart';
import '../../features/dashboard/screens/home_screen.dart';
import '../../features/grades/screens/grades_screen.dart';
import '../../features/messaging/providers/messages_providers.dart';
import '../../features/timetable/screens/timetable_screen.dart';
import '../notifications/push_unregister.dart';
import '../offline/conduct_draft_custody.dart';
import '../offline/sync_queue.dart';
import '../offline/sync_service.dart';
import 'native_logout.dart';
import 'native_logout_port.dart';
import 'revocation_tombstone.dart';
import 'unsynced_intent_count.dart';

/// Sandbox directory for the tombstone and install marker (not the Keychain).
Future<Directory> sessionCustodyDirectory() async => Directory(
      '${(await getApplicationSupportDirectory()).path}/session_custody',
    );

/// Disabled until native custody/profile approval. Approved composition may
/// override with HttpNativeLogoutPort and bind after the sign-in ceremony.
final nativeLogoutPortProvider =
    Provider<NativeLogoutPort>((_) => const UnbuiltNativeLogoutPort());

final revocationTombstoneStoreProvider = Provider<RevocationTombstoneStore>(
  (_) => RevocationTombstoneStore(sessionCustodyDirectory),
);

final logoutClockProvider = Provider<DateTime Function()>((_) => DateTime.now);

/// Explicit sign-out wiring for [AuthNotifier] (kept here for the 200-line cap).
Future<LogoutResult> runNativeSignOut(
  Ref ref,
  FlutterSecureStorage storage, {
  required String? userId,
  required String? tenantId,
  required String? accessToken,
  required Future<void> Function() providerSignOut,
  DiscardConfirmer? confirmDiscard,
}) {
  final logout = NativeLogout(
    storage: storage,
    port: ref.read(nativeLogoutPortProvider),
    tombstones: ref.read(revocationTombstoneStoreProvider),
    clock: ref.read(logoutClockProvider),
  );
  return logout.run(
    userId: userId,
    tenantId: tenantId,
    sessionId: providerSessionIdOf(accessToken),
    loadIntents: () async {
      final queue = ref.read(syncQueueProvider);
      await queue.init();
      return queue.all;
    },
    confirmDiscard: confirmDiscard,
    beforeRevocation: () async {
      // R48: unregister FCM token FIRST (still authenticated) so pushes stop.
      await unregisterPushToken(ref);
      _invalidateSessionProviders(ref);
    },
    providerSignOut: providerSignOut,
    wipeLocal: ({required bool purgeOwnerQueue}) async {
      // Purge the owner rows here with the ids already in hand: the wipe
      // helper's own owner purge reads authProvider, which from inside
      // AuthNotifier's ref is a self-dependency and silently fails.
      if (purgeOwnerQueue && userId != null && tenantId != null) {
        try {
          await ref
              .read(syncQueueProvider)
              .purgeOwner(userId: userId, tenantId: tenantId);
        } catch (e) {
          debugPrint('[Auth] Owner queue purge failed (non-fatal): $e');
        }
      }
      await wipeOfflineDataAndConductDrafts(ref);
    },
  );
}

/// The provider SDK sign-out used in production.
Future<void> supabaseProviderSignOut() =>
    Supabase.instance.client.auth.signOut();

void _invalidateSessionProviders(Ref ref) {
  try {
    ref.invalidate(conversationsProvider);
    ref.invalidate(syncQueueProvider);
    ref.invalidate(syncServiceProvider);
    ref.invalidate(syncStateProvider);
    ref.invalidate(dashboardStatsProvider);
    ref.invalidate(gradesProvider);
    ref.invalidate(timetableProvider);
    ref.invalidate(attendanceClassesProvider);
  } catch (e) {
    debugPrint('[Auth] Provider invalidation failed (non-fatal): $e');
  }
}
