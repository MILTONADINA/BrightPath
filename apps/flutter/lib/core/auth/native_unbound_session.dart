import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'auth_token_store.dart';
import 'native_logout_port.dart';
import 'native_session_authority.dart';

// CTO decision 2026-11-28 (draft ADR-012 amendment A2): a native sign-in is
// complete only when its bind has succeeded. There is no "signed in at the
// provider, unbound at the backend" state. A failed bind signs the new
// provider session out (best effort, bounded) and purges every local
// credential and custody entry written for it through the one secure adapter,
// as the ADR-012 7.1 logout purge does. A cold start that finds a provider
// credential with no bind record purges it before any use.

/// Plain, retryable sign-in copy: no technical detail and no identifiers.
const nativeSignInIncompleteMessage =
    'Sign-in could not be finished. Please try again.';

/// The ceremony succeeded but the bind did not, so the sign-in was undone.
class NativeSignInIncomplete implements Exception {
  const NativeSignInIncomplete();

  @override
  String toString() => nativeSignInIncompleteMessage;
}

/// Bound for the best-effort provider sign-out after a failed bind. The
/// provider sign-out path has no time bound of its own; this mirrors the
/// connect/receive timeout of the authenticated ApiClient transport.
const failedBindProviderSignOutBound = Duration(seconds: 15);

/// The bind record: the revocation-capability entry written at a successful
/// bind, carrying the generation of the session entry it was bound for. The
/// generation is what links the entry at rest to its bind on a cold start,
/// when no provider session id is readable without a request.
String bindRecordValue({
  required String sessionId,
  required String capability,
  required String generation,
}) =>
    jsonEncode({
      'sessionId': sessionId,
      'capability': capability,
      'generation': generation,
    });

/// Whether a bind record exists for the session entry of [generation].
Future<bool> hasBindRecord(
  FlutterSecureStorage storage,
  String generation,
) async {
  final entries = await storage.readAll();
  return entries.entries.any(
    (e) =>
        e.key.startsWith(revocationCapabilityKeyPrefix) &&
        _generationOf(e.value) == generation,
  );
}

String? _generationOf(String value) {
  try {
    final decoded = jsonDecode(value);
    final generation = decoded is Map ? decoded['generation'] : null;
    return generation is String && generation.isNotEmpty ? generation : null;
  } on FormatException {
    return null;
  }
}

extension NativeUnboundSession on NativeSessionAuthority {
  /// Cold start: a stored provider credential with no bind record is purged
  /// before any refresh or request. True when it purged. A storage failure
  /// propagates: the caller must not use the credential either.
  Future<bool> purgeUnboundCredential() async {
    if (!activationEnabled) return false;
    final stored = await sdkBridge.storedCredential();
    if (!stored.held) return false;
    final generation = stored.generation;
    if (generation != null && await hasBindRecord(custodyAdapter, generation)) {
      return false;
    }
    await purgeUnboundSession();
    return true;
  }

  /// [purgeUnboundCredential], with an unreadable store (locked, invalidated,
  /// a failed purge) answered null instead of thrown: nothing is proved.
  Future<bool?> checkUnbound() async {
    try {
      return await purgeUnboundCredential();
    } catch (_) {
      return null;
    }
  }

  /// The ADR-012 7.1 logout purge for a session that never completed its
  /// bind: authority memory, the session entry, retired keys, the sync fence
  /// and every identity blob. A failed bind leaves no capability entry (the
  /// port removes a partial one). The offline queue and Drift data stay.
  Future<void> purgeUnboundSession() async {
    final storage = custodyAdapter;
    try {
      await clear();
      await clearAuthTokens(storage);
    } finally {
      await purgeAuthIdentityByPrefix(storage);
    }
  }
}

/// Background isolate entry: [NativeUnboundSession.purgeUnboundCredential]
/// for the authority of [storage].
Future<bool> purgeUnboundCredentialIn(FlutterSecureStorage storage) =>
    NativeSessionAuthority.forStorage(storage).purgeUnboundCredential();

/// A failed bind: one provider sign-out attempt (best effort, bounded), then
/// the purge, then a typed, retryable refusal. No retry: a sign-in that did
/// not bind is not kept alive.
Future<Never> refuseUnboundSignIn(
  NativeSessionAuthority authority, {
  Future<void> Function()? providerSignOut,
}) async {
  try {
    await providerSignOut?.call().timeout(failedBindProviderSignOutBound);
  } catch (_) {
    // Best effort: the local purge below runs whatever the provider said.
  } finally {
    await authority.purgeUnboundSession();
  }
  throw const NativeSignInIncomplete();
}
