// Feature 80 FR-015 / US-80.5: plain-language state for a TLS failure or an
// unavailable network.
//
// Shown only for a typed UNAVAILABLE transport outcome. It never offers an
// "offline success", never presents cached data as current, and never offers
// to continue over an unverified connection: the only actions are retrying on
// the platform-verified transport and, implicitly, changing network.
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/security/transport_trust.dart';
import 'security_trust_copy.dart';
import 'transport_trust_providers.dart';

/// Whether [result] is a state this view presents.
bool showsSecureConnectionState(TransportTrustResult? result) =>
    result?.outcome == TransportOutcome.unavailable;

/// Inline status block: icon plus text (never colour alone) and a 48 dp
/// retry action. Renders nothing for trusted or indeterminate outcomes.
class SecureConnectionUnavailableView extends StatelessWidget {
  const SecureConnectionUnavailableView({
    super.key,
    required this.result,
    this.onRetry,
  });

  final TransportTrustResult? result;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    if (!showsSecureConnectionState(result)) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              Icons.gpp_maybe_outlined,
              size: 56,
              color: theme.colorScheme.error,
              semanticLabel: SecurityTrustCopy.secureConnectionIconLabel,
            ),
            const SizedBox(height: 16),
            Text(
              SecurityTrustCopy.secureConnectionUnavailable,
              textAlign: TextAlign.center,
              style: theme.textTheme.titleMedium,
            ),
            if (onRetry != null) ...[
              const SizedBox(height: 20),
              FilledButton.icon(
                key: const Key('secure-connection-retry'),
                style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: onRetry,
                icon: const Icon(Icons.refresh),
                label: const Text(SecurityTrustCopy.tryAgain),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Full-screen variant for a route or a blocking startup state.
class SecureConnectionUnavailableScreen extends StatelessWidget {
  const SecureConnectionUnavailableScreen({
    super.key,
    required this.result,
    this.onRetry,
  });

  final TransportTrustResult result;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          child: SecureConnectionUnavailableView(
            result: result,
            onRetry: onRetry,
          ),
        ),
      ),
    ),
  );
}

/// Compact banner that follows the shared [TransportTrustMonitor]. It is
/// presentation only and sends nothing anywhere.
class SecureConnectionBanner extends ConsumerWidget {
  const SecureConnectionBanner({super.key, this.onRetry});

  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final monitor = ref.watch(transportTrustMonitorProvider);
    return ValueListenableBuilder<TransportTrustResult?>(
      valueListenable: monitor,
      builder: (context, result, _) {
        if (!showsSecureConnectionState(result)) {
          return const SizedBox.shrink();
        }
        final scheme = Theme.of(context).colorScheme;
        return Semantics(
          container: true,
          liveRegion: true,
          child: Material(
            color: scheme.errorContainer,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                children: [
                  Icon(
                    Icons.gpp_maybe_outlined,
                    color: scheme.onErrorContainer,
                    semanticLabel: SecurityTrustCopy.secureConnectionIconLabel,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      SecurityTrustCopy.secureConnectionUnavailable,
                      style: TextStyle(color: scheme.onErrorContainer),
                    ),
                  ),
                  if (onRetry != null)
                    TextButton(
                      key: const Key('secure-connection-banner-retry'),
                      style: TextButton.styleFrom(
                        minimumSize: const Size(48, 48),
                        foregroundColor: scheme.onErrorContainer,
                      ),
                      onPressed: onRetry,
                      child: const Text(SecurityTrustCopy.tryAgain),
                    ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
