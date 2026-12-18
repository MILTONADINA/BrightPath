import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/app_localizations_generated/l10n/app_localizations.dart';
import '../auth/auth_service.dart' show AuthState, AuthStatus, authProvider;
import 'connectivity_monitor.dart' show isOnlineProvider;
import 'sync_state.dart';

/// User-facing sync status derived from authoritative reachability and queue
/// state (FR-025, BP-OFFLINE-STATUS-UX-001). Wi-Fi presence is not reachability:
/// [serverReachable] is true only after a NestJS health probe succeeds.
enum SyncDisplayStatus { synchronized, pending, attention, unreachable }

SyncDisplayStatus deriveSyncDisplayStatus({
  required SyncState state,
  required bool serverReachable,
}) {
  if (!serverReachable) return SyncDisplayStatus.unreachable;
  if (state.failedCount > 0 || state.conflictedCount > 0) {
    return SyncDisplayStatus.attention;
  }
  if (state.pendingCount > 0 || state.isSyncing) {
    return SyncDisplayStatus.pending;
  }
  return SyncDisplayStatus.synchronized;
}

String syncDisplayStatusLabel(SyncDisplayStatus status) => switch (status) {
      SyncDisplayStatus.synchronized => 'All synced',
      SyncDisplayStatus.pending => 'Waiting',
      SyncDisplayStatus.attention => 'Attention',
      SyncDisplayStatus.unreachable => 'Unreachable',
    };

/// "All changes synced" is true only for [SyncDisplayStatus.synchronized]: an
/// unreachable server, a pending intent, a failure or one open conflict keep it
/// false (FR-025).
bool allChangesSynced(SyncDisplayStatus status) =>
    status == SyncDisplayStatus.synchronized;

/// Localized production label. The unreachable label states "not
/// synchronized" in words; it never reuses the synchronized copy.
String localizedSyncDisplayStatus(
  AppLocalizations l10n,
  SyncDisplayStatus status,
) =>
    switch (status) {
      SyncDisplayStatus.synchronized => l10n.syncStatusSynchronized,
      SyncDisplayStatus.pending => l10n.syncStatusPending,
      SyncDisplayStatus.attention => l10n.syncStatusAttention,
      SyncDisplayStatus.unreachable => l10n.syncStatusUnreachable,
    };

final syncDisplayStatusProvider = Provider<SyncDisplayStatus>((ref) {
  return deriveSyncDisplayStatus(
    state: ref.watch(syncStateProvider),
    serverReachable: ref.watch(isOnlineProvider),
  );
});

/// True when a signed-in principal (user and tenant) exists, i.e. when the
/// authenticated reachability probe is actually sent
/// (`authenticated_reachability.dart` skips it without one).
bool hasSyncPrincipal(AuthState auth) =>
    auth.status != AuthStatus.unauthenticated &&
    auth.user != null &&
    auth.tenantId != null;

/// Status for the visible sync strip, or null when there is no signed-in
/// principal. Signed out, no probe runs and there is no queue, so a false
/// `isOnlineProvider` means "unknown: nobody is signed in", never "the probe
/// failed"; showing "unreachable" there would report a false outage. Queueing
/// decisions keep using [syncDisplayStatusProvider] / `isOnlineProvider`.
final syncStripStatusProvider = Provider<SyncDisplayStatus?>((ref) {
  final signedIn = ref.watch(authProvider.select(hasSyncPrincipal));
  if (!signedIn) return null;
  return ref.watch(syncDisplayStatusProvider);
});
