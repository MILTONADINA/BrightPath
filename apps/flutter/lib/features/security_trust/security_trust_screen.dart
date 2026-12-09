// Feature 80 FR-018 / FR-019 / US-80.5: 'Security & connection' screen.
//
// Shows the transport-trust state (platform TLS only), the advisory
// device-integrity notice (never grants or denies access; no detector is
// approved, so the default signal is notChecked) and the biometric status.
// Biometric unlock is DISABLED by default (no local_auth dependency or design
// is approved): every raw result goes through [BiometricOutcomeView] under the
// disabled policy and every branch offers password sign-in.
// Presentation only: nothing here sends, records or decides authority.
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/security/transport_trust.dart';
import 'biometric_outcome_view.dart';
import 'biometric_unlock_policy.dart';
import 'device_integrity_notice_card.dart';
import 'secure_connection_unavailable_view.dart';
import 'transport_trust_providers.dart';

/// Not under '/security', which is role-guarded for campus security staff.
const String securityTrustRoute = '/settings/security';

/// Where every biometric branch sends the user for password sign-in.
const String securityTrustPasswordSignInRoute = '/login';

abstract final class SecurityTrustScreenCopy {
  static const String title = 'Security & connection';
  static const String connectionHeading = 'Connection';
  static const String deviceHeading = 'This device';
  static const String unlockHeading = 'Fingerprint or face unlock';
  static const String notCheckedYet =
      'Not checked yet. Your phone checks the connection the next time '
      'BrightPath connects.';
  static const String verified =
      'Your phone verified a secure connection to BrightPath.';
  static const String unconfirmed =
      "We couldn't confirm whether your last request reached BrightPath. "
      'It will be checked again; nothing is assumed to have worked.';
  static const String noDeviceNotice =
      'There is no notice about this device. A device check never changes '
      'what you can do in BrightPath.';
  static const String entrySubtitle =
      'Connection, device notice and sign-in options';
}

class SecurityTrustScreen extends ConsumerStatefulWidget {
  const SecurityTrustScreen({
    super.key,
    this.biometricResult = BiometricResult.unavailable,
    this.integritySignal = DeviceIntegritySignal.notChecked,
    this.biometricPolicy = activeBiometricUnlockPolicy,
    this.onPasswordSignIn,
  });

  final BiometricResult biometricResult;
  final DeviceIntegritySignal integritySignal;
  final BiometricUnlockPolicy biometricPolicy;

  /// Overrides navigation to [securityTrustPasswordSignInRoute] (tests).
  final VoidCallback? onPasswordSignIn;

  @override
  ConsumerState<SecurityTrustScreen> createState() =>
      _SecurityTrustScreenState();
}

class _SecurityTrustScreenState extends ConsumerState<SecurityTrustScreen> {
  bool _noticeDismissed = false;

  @override
  Widget build(BuildContext context) {
    final monitor = ref.watch(transportTrustMonitorProvider);
    final notice = DeviceIntegrityNotice(widget.integritySignal);
    return Scaffold(
      appBar: AppBar(title: const Text(SecurityTrustScreenCopy.title)),
      body: SafeArea(
        child: ListView(
          key: const Key('security-trust-screen'),
          padding: const EdgeInsets.symmetric(vertical: 8),
          children: [
            const _Heading(SecurityTrustScreenCopy.connectionHeading),
            ValueListenableBuilder<TransportTrustResult?>(
              valueListenable: monitor,
              builder: (context, result, _) => _ConnectionStatus(result),
            ),
            const _Heading(SecurityTrustScreenCopy.deviceHeading),
            if (notice.showNotice && !_noticeDismissed)
              DeviceIntegrityNoticeCard(
                notice: notice,
                onDismiss: () => setState(() => _noticeDismissed = true),
              )
            else
              const _StatusLine(
                icon: Icons.info_outline,
                text: SecurityTrustScreenCopy.noDeviceNotice,
              ),
            const _Heading(SecurityTrustScreenCopy.unlockHeading),
            BiometricOutcomeView(
              result: widget.biometricResult,
              policy: widget.biometricPolicy,
              onPasswordSignIn: widget.onPasswordSignIn ??
                  () => context.go(securityTrustPasswordSignInRoute),
            ),
          ],
        ),
      ),
    );
  }
}

class _ConnectionStatus extends StatelessWidget {
  const _ConnectionStatus(this.result);

  final TransportTrustResult? result;

  @override
  Widget build(BuildContext context) {
    final r = result;
    if (showsSecureConnectionState(r)) {
      return SecureConnectionUnavailableView(result: r);
    }
    return switch (r?.outcome) {
      TransportOutcome.trusted => const _StatusLine(
          key: Key('security-trust-connection-verified'),
          icon: Icons.verified_user_outlined,
          text: SecurityTrustScreenCopy.verified,
        ),
      TransportOutcome.indeterminate => const _StatusLine(
          key: Key('security-trust-connection-unconfirmed'),
          icon: Icons.help_outline,
          text: SecurityTrustScreenCopy.unconfirmed,
        ),
      _ => const _StatusLine(
          key: Key('security-trust-connection-not-checked'),
          icon: Icons.hourglass_empty,
          text: SecurityTrustScreenCopy.notCheckedYet,
        ),
    };
  }
}

/// Icon plus text, never colour alone; the text is the spoken label.
class _StatusLine extends StatelessWidget {
  const _StatusLine({super.key, required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => MergeSemantics(
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(
              children: [
                ExcludeSemantics(child: Icon(icon)),
                const SizedBox(width: 12),
                Expanded(child: Text(text)),
              ],
            ),
          ),
        ),
      );
}

class _Heading extends StatelessWidget {
  const _Heading(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Semantics(
        header: true,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
          child: Text(text, style: Theme.of(context).textTheme.titleSmall),
        ),
      );
}

/// Entry point for a settings or profile screen (wired by the integrator).
class SecurityTrustEntryTile extends StatelessWidget {
  const SecurityTrustEntryTile({super.key});

  @override
  Widget build(BuildContext context) => ListTile(
        key: const Key('security-trust-entry'),
        leading: const Icon(Icons.shield_outlined),
        title: const Text(SecurityTrustScreenCopy.title),
        subtitle: const Text(SecurityTrustScreenCopy.entrySubtitle),
        trailing: const Icon(Icons.chevron_right),
        onTap: () => context.push(securityTrustRoute),
      );
}
