import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_compliance_api.dart';
import '../../../core/auth/auth_service.dart';
import 'mfa_enrollment_details.dart';
import '../typed_failure_messages.dart';
import '../widgets/logout_prompt.dart';
import 'login_screen_components.dart';

class MfaRequiredScreen extends ConsumerStatefulWidget {
  const MfaRequiredScreen({super.key});

  @override
  ConsumerState<MfaRequiredScreen> createState() => _MfaRequiredScreenState();
}

class _MfaRequiredScreenState extends ConsumerState<MfaRequiredScreen> {
  final _code = TextEditingController();
  MfaEnrollment? _enrollment;
  bool _loading = true;
  bool _needsEnrollment = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    Future<void>.microtask(_loadStatus);
  }

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _loadStatus() async {
    try {
      final status = await ref
          .read(authComplianceGatewayProvider)
          .loadMfaStatus();
      if (mounted) {
        setState(() {
          _needsEnrollment = !status.enabled || !status.verified;
          _loading = false;
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() {
          _error = authFailureMessage(error, AuthFailureContext.mfa);
          _loading = false;
        });
      }
    }
  }

  Future<void> _beginEnrollment() async {
    final userId = ref.read(authProvider).user?.id;
    if (userId == null) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final enrollment = await ref
          .read(authComplianceGatewayProvider)
          .beginMfaEnrollment(userId);
      if (mounted) setState(() => _enrollment = enrollment);
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = authFailureMessage(error, AuthFailureContext.mfa),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _verify() async {
    final userId = ref.read(authProvider).user?.id;
    final code = _code.text.trim();
    if (userId == null || code.isEmpty) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final valid = await ref
          .read(authComplianceGatewayProvider)
          .verifyMfa(userId, code);
      if (!valid) {
        if (mounted) setState(() => _error = 'That code was not accepted.');
        return;
      }
      await ref.read(authProvider.notifier).refreshIdentityAfterCompliance();
    } catch (error) {
      if (mounted) {
        setState(
          () => _error = authFailureMessage(error, AuthFailureContext.mfa),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Two-step verification'),
        actions: [
          TextButton(
            onPressed: _loading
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
              constraints: const BoxConstraints(maxWidth: 480),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Icon(Icons.phonelink_lock, size: 56),
                  const SizedBox(height: 16),
                  Text(
                    'Your school requires MFA',
                    style: Theme.of(context).textTheme.headlineSmall,
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'Complete an authenticator challenge to continue.',
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 24),
                  if (_error != null) ...[
                    LoginErrorBanner(message: _error!),
                    const SizedBox(height: 12),
                  ],
                  if (_loading)
                    const Center(child: CircularProgressIndicator())
                  else if (_needsEnrollment && _enrollment == null)
                    FilledButton.icon(
                      style: FilledButton.styleFrom(
                        minimumSize: const Size.fromHeight(48),
                      ),
                      key: const ValueKey('begin-mfa-enrollment'),
                      onPressed: _beginEnrollment,
                      icon: const Icon(Icons.add_moderator_outlined),
                      label: const Text('Set up authenticator'),
                    )
                  else ...[
                    if (_enrollment != null) ...[
                      MfaEnrollmentDetails(enrollment: _enrollment!),
                      const SizedBox(height: 20),
                    ],
                    TextField(
                      key: const ValueKey('mfa-code'),
                      controller: _code,
                      keyboardType: TextInputType.text,
                      maxLength: 64,
                      decoration: const InputDecoration(
                        labelText: 'Authenticator or recovery code',
                      ),
                      onSubmitted: (_) => _verify(),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        minimumSize: const Size.fromHeight(48),
                      ),
                      key: const ValueKey('verify-mfa'),
                      onPressed: _verify,
                      child: const Text('Verify and continue'),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
