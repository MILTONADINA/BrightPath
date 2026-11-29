import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import '../api/api_client.dart';
import '../monitoring/sentry_service.dart';
import '../offline/sync_service.dart';
import '../offline/conduct_draft_custody.dart';
import 'sync_session_fence.dart';
import 'app_secure_storage.dart';
import 'auth_actions.dart';
import 'auth_sign_out.dart';
import 'auth_compliance_requirement.dart';
import 'auth_identity_fetcher.dart';
import 'auth_state.dart';
import 'auth_token_store.dart';
import 'locked_entry_partition.dart';
import 'native_logout.dart';
import 'native_session_authority.dart';
import 'native_unbound_session.dart';
import '../api/native_session_refresh.dart';
import 'unsynced_intent_count.dart';

export 'auth_state.dart' show AuthState, AuthStatus;
export 'sync_session_fence.dart' show syncUserIdKey, syncTenantIdKey;

part 'auth_hydration.dart';
part 'auth_session_events.dart';

/// Auth notifier using Riverpod Notifier (v2 pattern).
///
/// Session hydration, custody restore and the auth-event handler live in
/// `auth_hydration.dart`; this file keeps the boot sequence and the
/// user-facing actions.
class AuthNotifier extends AuthHydration {
  @override
  AuthState build() {
    final session = currentSession;
    // Defer until Riverpod has installed the returned state.
    Future<void>.microtask(initializeAuth);
    // R89: expose an already-known principal synchronously so GoRouter retains
    // a protected cold-start deep link while roles hydrate. ADR-012 4.3 means
    // the SDK holds no restorable session, so a fresh launch gets null here and
    // the authority's restored identity arrives through hydrateSession.
    return AuthState(user: session?.user);
  }

  @protected
  Future<void> initializeAuth() => _init();

  /// ADR-012 4.3/4.5: authority-owned boot.
  ///
  /// The kill switch purges any provider credential a previous build left at
  /// rest (ADR-012 7/8), then the authority restores one session generation.
  /// Only a null-session `signedOut` event ends a session: a null
  /// `initialSession` at subscribe time must not sign a booting user out, and
  /// a retryable refresh failure is a stream error, never a sign-out.
  Future<void> _init() async {
    final authority = NativeSessionAuthority.forStorage(secureStorage);
    if (!authority.activationEnabled) {
      // A build that claims no custody must not leave a usable credential
      // behind; a locked keystore must not block boot either (ADR-012 8).
      try {
        await _clearTokens();
      } catch (e) {
        debugPrint('[Auth] Kill-switch custody purge failed: $e');
      }
      state = state.signedOut();
      return;
    }
    await restoreCustodySession();
    Supabase.instance.client.auth.onAuthStateChange.listen(
      (data) {
        if (data.session != null || data.event == AuthChangeEvent.signedOut) {
          unawaited(handleAuthSessionEventForTesting(data.session));
        }
      },
      onError: (Object _, StackTrace __) {},
    );
  }

  /// Sign in with a password; hydration is driven by the auth-state listener.
  /// A failed bind undoes the sign-in (draft amendment A2): signed out, and
  /// the typed [NativeSignInIncomplete] reaches the sign-in screen.
  Future<void> signIn({required String email, required String password}) async {
    try {
      await supabaseSignIn(
        email: email,
        password: password,
        sessionPort: ref.read(nativeLogoutPortProvider),
        providerSignOut: providerSignOut,
      );
    } on NativeSignInIncomplete {
      _hydrationGeneration++;
      state = state.signedOut();
      rethrow;
    }
  }

  /// Send a password-reset email. Callers must surface a non-enumerating
  /// message — this never reveals whether the account exists.
  Future<void> resetPassword({required String email}) =>
      supabaseResetPassword(email: email);

  /// Explicit logout (ADR-012 7.1). Unsynced work is never discarded here:
  /// it stays fenced to its owner. Use [signOutConfirmed] to offer discard.
  Future<void> signOut() => signOutConfirmed(null);

  /// [confirmDiscard] is shown the unsynced count; discard only on true.
  ///
  /// ADR-012 7.1/NATIVE-SESSION-AC-002: the signed-in UI ends even when the
  /// provider call failed. The tombstone reports the revocation as pending, so
  /// nothing claims remote revocation finished.
  Future<LogoutResult> signOutConfirmed(DiscardConfirmer? confirmDiscard) async {
    final result = await runNativeSignOut(
      ref,
      secureStorage,
      userId: state.user?.id,
      tenantId: state.tenantId,
      accessToken: currentSession?.accessToken,
      providerSignOut: providerSignOut,
      confirmDiscard: confirmDiscard,
    );
    if (result.status != LogoutStatus.cancelled) {
      _hydrationGeneration++;
      state = state.signedOut();
      SentryService.setUser();
    }
    return result;
  }

  @protected
  Future<void> providerSignOut() => supabaseProviderSignOut();
}

final authProvider =
    NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
