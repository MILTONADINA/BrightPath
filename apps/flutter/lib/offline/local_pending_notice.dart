import 'package:material_ui/material_ui.dart';

import 'offline_copy.dart';

/// Feature 39 FR-002 / Screen Requirements (native): states what is waiting
/// on this device, labels it local/pending (never "saved"), and states the
/// device-loss RPO limit. Announced to screen readers; icon plus text, never
/// colour alone; the row grows with text scale.
class LocalPendingNotice extends StatelessWidget {
  const LocalPendingNotice({
    super.key,
    required this.pendingCount,
    this.noun = 'change',
    this.rpoStatement,
  });

  final int pendingCount;
  final String noun;

  /// Journey-specific RPO wording from its envelope; generic when null.
  final String? rpoStatement;

  @override
  Widget build(BuildContext context) {
    if (pendingCount <= 0) return const SizedBox.shrink();
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final rpo = (rpoStatement == null || rpoStatement!.trim().isEmpty)
        ? kDeviceLossRpoStatement
        : rpoStatement!;
    return Semantics(
      liveRegion: true,
      container: true,
      child: Material(
        color: scheme.secondaryContainer,
        child: SafeArea(
          bottom: false,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.phone_android, color: scheme.onSecondaryContainer),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          pendingUploadLabel(pendingCount, noun: noun),
                          key: const Key('local-pending-label'),
                          style: text.bodyMedium?.copyWith(
                            color: scheme.onSecondaryContainer,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        Text(
                          rpo,
                          key: const Key('local-pending-rpo'),
                          style: text.bodySmall?.copyWith(
                            color: scheme.onSecondaryContainer,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
