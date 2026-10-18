import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/auth/auth_service.dart';

/// Maps a raw password-recovery error to localized, user-safe copy.
/// Primary sign-in deliberately uses one identity-opaque message instead.
String passwordRecoveryErrorMessage(dynamic error) {
  final msg = error.toString().toLowerCase();
  if (msg.contains('invalid login')) return 'Invalid email or password';
  if (msg.contains('network')) {
    return 'No internet connection. Please check your network.';
  }
  if (msg.contains('too many')) {
    return 'Too many attempts. Please wait and try again.';
  }
  return 'Login failed. Please try again.';
}

/// Password-recovery handler extracted from [LoginScreen] to keep the screen
/// under the Flutter 200-line limit. Validates the email, fires the Supabase
/// recovery request via [authProvider], and surfaces a deliberately
/// non-enumerating confirmation (it never reveals whether the account exists).
///
/// Drives the screen's `_isLoading`/`_errorMessage` state through the supplied
/// callbacks so the screen's button handler stays a single call. [isMounted]
/// guards the post-await state writes.
Future<void> sendPasswordReset({
  required WidgetRef ref,
  required ScaffoldMessengerState messenger,
  required String email,
  required void Function(bool loading, String? error) setState,
  required bool Function() isMounted,
}) async {
  final trimmed = email.trim();
  // Validate before sending; reuse the login field's '@' rule.
  if (trimmed.isEmpty || !trimmed.contains('@')) {
    setState(false, 'Enter your email above to reset your password');
    return;
  }
  setState(true, null);
  String? error;
  try {
    await ref.read(authProvider.notifier).resetPassword(email: trimmed);
    messenger.showSnackBar(
      const SnackBar(
        content: Text(
          'If an account exists for that email, a reset link has been sent.',
        ),
      ),
    );
  } catch (e) {
    error = passwordRecoveryErrorMessage(e);
  } finally {
    if (isMounted()) setState(false, error);
  }
}
