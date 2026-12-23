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
import '../api/api_client.dart';
import '../database/database_provider.dart';
import '../notifications/push_unregister.dart';
import '../offline/connectivity_monitor.dart';
import '../offline/conduct_draft_custody.dart';
import '../offline/sync_queue.dart';
import '../offline/intent/intent_owner_custody.dart';
import '../offline/intent/intent_providers.dart';
import '../offline/sync_service.dart';
import 'generated_native_session_port.dart';
import 'native_logout.dart';
import 'native_logout_port.dart';
import 'native_session_authority.dart';
import 'revocation_tombstone.dart';
import 'unsynced_intent_count.dart';

/// Sandbox directory for the tombstone and install marker (not the Keychain).
Future<Directory> sessionCustodyDirectory() async => Directory(
      '${(await getApplicationSupportDirectory()).path}/session_custody',
    );

/// ADR-012 4.5/7.1: with the kill switch off (no approved custody profile)
/// the port sends nothing. Otherwise bind and logout use the generated client
/// on the shared authenticated ApiClient transport; revoke uses its isolated
/// capability-only transport.
final nativeLogoutPortProvider = Provider<NativeLogoutPort>((ref) {
  final authority = NativeSessionAuthority.instance;
  if (!authority.activationEnabled) return const UnbuiltNativeLogoutPort();
  return GeneratedNativeSessionPort(
    authenticated: ref.read(apiClientProvider).dio,
    authority: authority,
    isOnline: () => ref.read(isOnlineProvider),
    generation: () => ref.read(intentSessionGenerationProvider)(),
    onBound: (data) => ref.read(intentBindLeaseObserverProvider)(data),
  );
});

final revocationTombstoneStoreProvider = Provider<RevocationTombstoneStore>(
  (_) => RevocationTombstoneStore(sessionCustodyDirectory),
);

final logoutClockProvider = Provider<DateTime Function()>((_) => DateTime.now);

/// The owner's unsynced work exactly as sign-out counts it, for the prompt's
/// "Sync first" recount. Throws when a store cannot be read.
typedef UnsyncedWorkCounter = Future<UnsyncedIntentCount> Function(
  String userId,
  String tenantId,
);

final unsyncedWorkCounterProvider = Provider<UnsyncedWorkCounter>(
  (ref) => (userId, tenantId) => countUnsyncedWork(
        userId: userId,
        tenantId: tenantId,
        loadIntents: () => _queuedOperations(ref),
        loadTypedCount: () async =>
            (await _typedCustody(ref).read(userId: userId, tenantId: tenantId))
                .count,
      ),
);

/// Loaded before it is read: an unloaded queue would read as empty.
Future<List<SyncOperation>> _queuedOperations(Ref ref) async {
  final queue = ref.read(syncQueueProvider);
  await queue.init();
  return queue.all;
}

IntentOwnerCustody _typedCustody(Ref ref) =>
    IntentOwnerCustody(ref.read(appDatabaseProvider));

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
  // The rows the count saw. A purge happens only when nothing was unsynced or
  // the person confirmed the count, so a row that was never counted is never
  // purged: it stays with its owner.
  var counted = TypedWorkSnapshot.empty;
  var countedOperations = <String>{};
  return logout.run(
    userId: userId,
    tenantId: tenantId,
    sessionId: providerSessionIdOf(accessToken),
    loadIntents: () async {
      final operations = await _queuedOperations(ref);
      countedOperations = {for (final operation in operations) operation.id};
      return operations;
    },
    loadTypedCount: () async {
      if (userId == null || tenantId == null) return UnsyncedIntentCount.none;
      counted =
          await _typedCustody(ref).read(userId: userId, tenantId: tenantId);
      return counted.count;
    },
    confirmDiscard: confirmDiscard,
    beforeRevocation: () async {
      // R48: unregister FCM token FIRST (still authenticated) so pushes stop.
      await unregisterPushToken(ref);
      _invalidateSessionProviders(ref);
    },
    // Kill switch off: no provider session can exist, so no provider call.
    providerSignOut:
        NativeSessionAuthority.forStorage(storage).activationEnabled
            ? providerSignOut
            : () async {},
    wipeLocal: ({required bool purgeOwnerQueue}) async {
      // Purge the owner rows here with the ids already in hand: the wipe
      // helper's own owner purge reads authProvider, which from inside
      // AuthNotifier's ref is a self-dependency and silently fails.
      if (purgeOwnerQueue && userId != null && tenantId != null) {
        try {
          await ref.read(syncQueueProvider).purgeCounted(
                userId: userId,
                tenantId: tenantId,
                ids: countedOperations,
              );
        } catch (e) {
          debugPrint('[Auth] Owner queue purge failed (non-fatal): $e');
        }
        try {
          await _typedCustody(ref)
              .purge(userId: userId, tenantId: tenantId, named: counted);
        } catch (e) {
          debugPrint('[Auth] Typed work purge failed (rows retained): $e');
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
