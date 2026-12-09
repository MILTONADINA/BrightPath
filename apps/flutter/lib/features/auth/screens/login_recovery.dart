import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../typed_failure_messages.dart';

/// Maps a password-recovery failure to user-safe copy by its failure CODE
/// (feature 53 US-53.2), never by message text, and never reveals whether the
/// account exists. Primary sign-in uses one identity-opaque message instead.
String passwordRecoveryErrorMessage(Object error) =>
    authFailureMessage(error, AuthFailureContext.passwordRecovery);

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
