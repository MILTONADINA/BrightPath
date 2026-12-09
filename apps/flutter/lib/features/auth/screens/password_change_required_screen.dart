import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_compliance_api.dart';
import '../../../core/auth/auth_service.dart';
import '../typed_failure_messages.dart';
import '../widgets/logout_prompt.dart';
import 'login_screen_components.dart';

String? validateCompliancePassword(String? value) {
  final password = value ?? '';
  if (password.length < 12) return 'Use at least 12 characters';
  if (!RegExp(r'[A-Z]').hasMatch(password)) {
    return 'Add an uppercase letter';
  }
  if (!RegExp(r'[a-z]').hasMatch(password)) {
    return 'Add a lowercase letter';
  }
  if (!RegExp(r'[0-9]').hasMatch(password)) return 'Add a number';
  if (!RegExp(r'''[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]''').hasMatch(password)) {
    return 'Add a special character';
  }
  return null;
}

class PasswordChangeRequiredScreen extends ConsumerStatefulWidget {
  const PasswordChangeRequiredScreen({super.key});

  @override
  ConsumerState<PasswordChangeRequiredScreen> createState() =>
      _PasswordChangeRequiredScreenState();
}

class _PasswordChangeRequiredScreenState
    extends ConsumerState<PasswordChangeRequiredScreen> {
  final _formKey = GlobalKey<FormState>();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();
  bool _saving = false;
  bool _obscure = true;
  String? _error;

  @override
  void dispose() {
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await ref
          .read(authComplianceGatewayProvider)
          .changeRequiredPassword(_password.text);
      await ref.read(authProvider.notifier).refreshIdentityAfterCompliance();
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = authFailureMessage(
            error,
            AuthFailureContext.passwordChange,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Secure your account'),
        actions: [
          TextButton(
            onPressed: _saving
                ? null
                : () => ref.read(authProvider.notifier).signOutConfirmed(
                      logoutPromptFor(context, ref),
                    ),
            child: const Text('Sign out'),
          ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Icon(Icons.password, size: 56),
                    const SizedBox(height: 16),
                    Text(
                      'Change your temporary password',
                      style: Theme.of(context).textTheme.headlineSmall,
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Your school requires a private password before you can '
                      'continue. Use 12+ characters with upper- and lowercase '
                      'letters, a number, and a special character.',
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 24),
                    if (_error != null) ...[
                      LoginErrorBanner(message: _error!),
                      const SizedBox(height: 12),
                    ],
                    TextFormField(
                      key: const ValueKey('required-password'),
                      controller: _password,
                      obscureText: _obscure,
                      autofillHints: const [AutofillHints.newPassword],
                      decoration: InputDecoration(
                        labelText: 'New password',
                        suffixIcon: IconButton(
                          tooltip: _obscure ? 'Show password' : 'Hide password',
                          onPressed: () => setState(() => _obscure = !_obscure),
                          icon: Icon(
                            _obscure ? Icons.visibility_off : Icons.visibility,
                          ),
                        ),
                      ),
                      validator: validateCompliancePassword,
                    ),
                    const SizedBox(height: 16),
                    TextFormField(
                      key: const ValueKey('required-password-confirmation'),
                      controller: _confirmation,
                      obscureText: _obscure,
                      decoration: const InputDecoration(
                        labelText: 'Confirm password',
                      ),
                      validator: (value) => value == _password.text
                          ? null
                          : 'Passwords do not match',
                      onFieldSubmitted: (_) => _submit(),
                    ),
                    const SizedBox(height: 24),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        minimumSize: const Size.fromHeight(48),
                      ),
                      onPressed: _saving ? null : _submit,
                      child: _saving
                          ? const SizedBox.square(
                              dimension: 20,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Text('Change password'),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
