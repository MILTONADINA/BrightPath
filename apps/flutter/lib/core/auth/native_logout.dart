import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../offline/sync_operation.dart';
import 'auth_token_store.dart';
import 'native_logout_port.dart';
import 'revocation_tombstone.dart';
import 'unsynced_intent_count.dart';

enum LogoutStatus {
  /// The user declined to discard unsynced work; nothing was touched.
  cancelled,

  /// Signed out and the server acknowledged the remote revocation.
  revoked,

  /// Signed out locally; the remote session stays live until the deferred
  /// revocation is acknowledged. Never reported as revoked.
  revocationPending,
}

class LogoutResult {
  const LogoutResult(
    this.status, {
    this.unsynced = UnsyncedIntentCount.none,
    this.discardedUnsynced = false,
    this.tombstoneRecorded = false,
  });
  final LogoutStatus status;
  final UnsyncedIntentCount unsynced;
  final bool discardedUnsynced;
  final bool tombstoneRecorded;
}

/// The explicit-logout sequence of ADR-012 7.1 (`NATIVE-SESSION-AC-002`).
///
/// Order: count and confirm, [beforeRevocation] (push unregister while still
/// authenticated), attempt revocation, write the tombstone unless
/// acknowledged, provider sign-out, local wipe, then the credential purge. The
/// purge runs in a `finally`, so a throwing provider sign-out (offline) or wipe
/// can never leave tokens behind.
class NativeLogout {
  NativeLogout({
    required this.storage,
    required this.port,
    required this.tombstones,
    required this.clock,
  });

  final FlutterSecureStorage storage;
  final NativeLogoutPort port;
  final RevocationTombstoneStore tombstones;
  final DateTime Function() clock;

  Future<LogoutResult> run({
    required String? userId,
    required String? tenantId,
    required String? sessionId,
    required Future<List<SyncOperation>> Function() loadIntents,
    required DiscardConfirmer? confirmDiscard,
    required Future<void> Function() beforeRevocation,
    required Future<void> Function() providerSignOut,
    required Future<void> Function({required bool purgeOwnerQueue}) wipeLocal,
    // Typed intents and outbox rows. A caller that omits it counts none, so
    // its [wipeLocal] must not purge any typed row.
    Future<UnsyncedIntentCount> Function()? loadTypedCount,
  }) async {
    UnsyncedIntentCount? unsynced;
    try {
      unsynced = await countUnsyncedWork(
        userId: userId,
        tenantId: tenantId,
        loadIntents: loadIntents,
        loadTypedCount: loadTypedCount ?? () async => UnsyncedIntentCount.none,
      );
    } catch (e) {
      debugPrint('[Auth] Unsynced count unavailable; keeping queue: $e');
    }
    // Unknown count: never discard, but tell the person before signing out.
    // Known work: discard only on confirmation; with no confirmer the work
    // stays fenced to its owner (no discard).
    var discard = unsynced != null && unsynced.total == 0;
    final shown = unsynced ?? UnsyncedIntentCount.unreadable;
    if (!discard && confirmDiscard != null) {
      if (!await confirmDiscard(shown)) {
        return LogoutResult(LogoutStatus.cancelled, unsynced: shown);
      }
      discard = shown.readable;
    }
    var tombstoneRecorded = false;
    var ack = RevocationAck.indeterminate;
    try {
      await beforeRevocation();
      try {
        ack = await port.logoutCurrentSession();
      } catch (e) {
        ack = RevocationAck.indeterminate;
      }
      if (ack == RevocationAck.acknowledged) {
        if (sessionId != null) {
          await storage.delete(key: revocationCapabilityKey(sessionId));
        }
      } else {
        tombstoneRecorded = await _recordTombstone(sessionId);
      }
      try {
        await providerSignOut();
      } catch (e) {
        debugPrint('[Auth] Provider sign-out failed (local purge continues)');
      }
      await wipeLocal(purgeOwnerQueue: discard);
    } finally {
      await clearAuthTokens(storage);
      await purgeAuthIdentityByPrefix(storage);
    }
    return LogoutResult(
      ack == RevocationAck.acknowledged
          ? LogoutStatus.revoked
          : LogoutStatus.revocationPending,
      unsynced: unsynced ?? UnsyncedIntentCount.none,
      discardedUnsynced: discard && (unsynced?.total ?? 0) > 0,
      tombstoneRecorded: tombstoneRecorded,
    );
  }

  Future<bool> _recordTombstone(String? sessionId) async {
    try {
      await tombstones.write(
        RevocationTombstone(sessionId: sessionId, issuedAt: clock()),
      );
      return true;
    } catch (e) {
      // Credentials are still purged: leaving them is the worse failure.
      debugPrint('[Auth] Revocation tombstone write failed: $e');
      return false;
    }
  }
}

/// Send each pending tombstone's capability to the capability-only endpoint.
/// The tombstone and capability are deleted only after an acknowledgement.
/// Returns the number still pending.
Future<int> flushPendingRevocations({
  required FlutterSecureStorage storage,
  required NativeLogoutPort port,
  required RevocationTombstoneStore tombstones,
}) async {
  var pending = 0;
  for (final tombstone in await tombstones.list()) {
    final id = tombstone.sessionId;
    final capability = id == null
        ? null
        : await storage.read(key: revocationCapabilityKey(id));
    var ack = RevocationAck.indeterminate;
    if (capability != null) {
      try {
        ack = await port.revokeWithCapability(capability);
      } catch (_) {
        ack = RevocationAck.indeterminate;
      }
    }
    if (ack == RevocationAck.acknowledged) {
      await storage.delete(key: revocationCapabilityKey(id!));
      await tombstones.delete(tombstone);
    } else {
      pending++;
    }
  }
  return pending;
}
