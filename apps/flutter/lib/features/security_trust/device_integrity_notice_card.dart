// Feature 80 FR-018 / FR-019 / US-80.5: device-integrity notice.
//
// A root/jailbreak signal is a local, advisory notice only. This widget never
// grants or denies access, never blocks navigation, offers no action that
// changes access, and sends nothing to the server (it has no network or
// telemetry dependency at all). A "clean" or "not checked" signal shows
// nothing, so a false negative is never presented as a security guarantee.
import 'package:material_ui/material_ui.dart';

import '../../core/security/transport_trust.dart';
import 'security_trust_copy.dart';

class DeviceIntegrityNoticeCard extends StatelessWidget {
  const DeviceIntegrityNoticeCard({
    super.key,
    required this.notice,
    this.onDismiss,
  });

  final DeviceIntegrityNotice notice;

  /// Hides the notice locally; it records and sends nothing.
  final VoidCallback? onDismiss;

  @override
  Widget build(BuildContext context) {
    if (!notice.showNotice) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Semantics(
      container: true,
      child: Card(
        margin: const EdgeInsets.all(16),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.info_outline,
                    semanticLabel: SecurityTrustCopy.deviceIntegrityIconLabel,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      SecurityTrustCopy.deviceIntegrityTitle,
                      style: theme.textTheme.titleMedium,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                SecurityTrustCopy.deviceIntegrityBody,
                style: theme.textTheme.bodyMedium,
              ),
              if (onDismiss != null)
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(
                    key: const Key('device-integrity-dismiss'),
                    style: TextButton.styleFrom(
                      minimumSize: const Size(48, 48),
                    ),
                    onPressed: onDismiss,
                    child: Text(
                      MaterialLocalizations.of(context).okButtonLabel,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
