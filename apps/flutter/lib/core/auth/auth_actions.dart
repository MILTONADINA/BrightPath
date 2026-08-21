import 'package:supabase_flutter/supabase_flutter.dart';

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
}) async {
  await Supabase.instance.client.auth.signInWithPassword(
    email: email,
    password: password,
  );
}

/// Send a password-reset email for [email]. Supabase delivers a recovery
/// link to the address on file; the caller must surface a deliberately
/// non-enumerating message (it does not reveal whether the account exists).
/// The redirect targets the configured Supabase recovery page until a native
/// set-new-password destination ships.
Future<void> supabaseResetPassword({required String email}) async {
  await Supabase.instance.client.auth.resetPasswordForEmail(email);
}
