import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'native_logout_port.dart';
import 'native_session_authority.dart';
import 'native_session_binding.dart';
import 'native_unbound_session.dart';

const primaryAuthenticationFailureMessage = 'Invalid email or password';

/// Deliberately contains no provider code or diagnostic text. Unauthenticated
/// callers must not be able to distinguish unknown, disabled, or rejected
/// identities from the exception that crosses this adapter boundary.
class PrimaryAuthenticationFailure implements Exception {
  const PrimaryAuthenticationFailure();

  @override
  String toString() => primaryAuthenticationFailureMessage;
}

@visibleForTesting
Future<void> runOpaquePrimaryAuthentication(
  Future<void> Function() providerSignIn,
) async {
  try {
    await providerSignIn();
  } catch (_) {
    throw const PrimaryAuthenticationFailure();
  }
}

// Credential calls, kept as free functions so `auth_service.dart` stays under
// the 200-line Flutter cap. They are DELIBERATELY not an
// `extension AuthActions on AuthNotifier`: extension methods dispatch
// statically, so a test fake's `@override Future<void> signIn(...)` would be
// inert and the real Supabase network call would run instead. AuthNotifier
// declares the real, overridable instance methods and delegates here.

/// Sign in with a password.
///
/// The auth-state listener owns token + scope hydration. Writing here too can
/// clear its freshly resolved tenant after a concurrent SIGNED_IN callback.
Future<void> supabaseSignIn({
  required String email,
  required String password,
  required NativeLogoutPort sessionPort,
  Future<void> Function()? providerSignOut,
}) =>
    gatedPrimaryAuthentication(
      NativeSessionAuthority.instance,
      () async => Supabase.instance.client.auth.signInWithPassword(
        email: email,
        password: password,
      ),
      sessionPort: sessionPort,
      providerSignOut: providerSignOut,
    );

/// F4 / ADR-012 4.5 (INV-SEC-022): the kill switch gates the ceremony itself.
/// With no approved custody profile the provider call never runs, so no
/// session can be issued or persisted; the refusal is typed
/// (NativeSignInUnavailable), not the opaque credential failure. D4 / O4: a
/// software-only or unknown Keystore level refuses the same way, before the
/// provider call, with reason keyHardwareNotAdmitted.
///
/// ADR-012 7.1: once the ceremony succeeds, the authority binds the new
/// session exactly once through [sessionPort], so NestJS issues the backend
/// session id and revocation capability that logout and revoke need. A
/// sign-in is complete only when that bind succeeded (CTO decision
/// 2026-11-28, draft amendment A2): otherwise one [providerSignOut] attempt,
/// the full purge, and [NativeSignInIncomplete]. No [sessionPort] (test seam
/// for the ceremony gate only) runs the ceremony without a bind.
@visibleForTesting
Future<void> gatedPrimaryAuthentication(
  NativeSessionAuthority authority,
  Future<void> Function() providerSignIn, {
  NativeLogoutPort? sessionPort,
  Future<void> Function()? providerSignOut,
}) async {
  await authority.sdkBridge.admitSignIn();
  authority.sdkBridge.beginSignIn();
  try {
    await runOpaquePrimaryAuthentication(providerSignIn);
  } catch (_) {
    authority.sdkBridge.abandonSignIn();
    rethrow;
  }
  if (sessionPort == null || await authority.bindAfterSignIn(sessionPort)) {
    return;
  }
  await refuseUnboundSignIn(authority, providerSignOut: providerSignOut);
}

/// Send a password-reset email for [email]. Supabase delivers a recovery
/// link to the address on file; the caller must surface a deliberately
/// non-enumerating message (it does not reveal whether the account exists).
/// The redirect targets the configured Supabase recovery page until a native
/// set-new-password destination ships.
Future<void> supabaseResetPassword({required String email}) async {
  await Supabase.instance.client.auth.resetPasswordForEmail(email);
}
