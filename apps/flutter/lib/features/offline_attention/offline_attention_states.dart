import 'package:material_ui/material_ui.dart';

import '../../core/offline/native_side_states.dart';
import 'attention_copy.dart';

/// Loading, empty, typed error, denied/revoked and the local-data label of
/// the "Needs attention" list. Every state has an icon plus text.
class AttentionMessageView extends StatelessWidget {
  const AttentionMessageView({
    super.key,
    required this.icon,
    required this.title,
    required this.body,
    this.action,
  });

  final IconData icon;
  final String title;
  final String body;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Semantics(
          container: true,
          label: '$title. $body',
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 48),
              const SizedBox(height: 16),
              Text(
                title,
                style: theme.textTheme.titleLarge,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(body, textAlign: TextAlign.center),
              if (action != null) ...[const SizedBox(height: 24), action!],
            ],
          ),
        ),
      ),
    );
  }
}

class AttentionLoadingView extends StatelessWidget {
  const AttentionLoadingView({super.key});

  @override
  Widget build(BuildContext context) => Center(
    child: Semantics(
      label: 'Loading the work kept on this phone',
      child: const CircularProgressIndicator(),
    ),
  );
}

class AttentionEmptyView extends StatelessWidget {
  const AttentionEmptyView({super.key});

  @override
  Widget build(BuildContext context) => const AttentionMessageView(
    key: ValueKey('attention-empty'),
    icon: Icons.task_alt,
    title: attentionEmpty,
    body: attentionEmptyBody,
  );
}

class AttentionErrorView extends StatelessWidget {
  const AttentionErrorView({super.key});

  @override
  Widget build(BuildContext context) => const AttentionMessageView(
    key: ValueKey('attention-error'),
    icon: Icons.report_outlined,
    title: attentionErrorTitle,
    body: attentionErrorBody,
  );
}

class AttentionDeniedView extends StatelessWidget {
  const AttentionDeniedView({super.key, this.onSupport});

  final VoidCallback? onSupport;

  @override
  Widget build(BuildContext context) => AttentionMessageView(
    key: const ValueKey('attention-denied'),
    icon: Icons.lock_outline,
    title: attentionDeniedTitle,
    body: attentionDeniedBody,
    action: onSupport == null
        ? null
        : OutlinedButton(
            style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48)),
            onPressed: onSupport,
            child: const Text('Get help'),
          ),
  );
}

/// Always shown above the list: this is device data. The phone's network
/// interface never stands in for the school server being reachable.
class AttentionLocalLabel extends StatelessWidget {
  const AttentionLocalLabel({super.key, required this.interfaceOnline});

  final bool interfaceOnline;

  @override
  Widget build(BuildContext context) {
    final facts = PresentedConnectionFacts(
      interfaceOnline: interfaceOnline,
      backendAnswered: false,
      pushReceived: false,
      authenticatedReadConfirmed: false,
      providerAccepted: false,
      settlementConfirmed: false,
    );
    final text = interfaceOnline ? attentionLocalLabel : attentionOfflineLabel;
    final reach = facts.backendReachable
        ? 'The school server answered.'
        : 'Not yet confirmed with the school server.';
    return Semantics(
      container: true,
      label: '$text $reach',
      child: Container(
        key: ValueKey(
          interfaceOnline ? 'attention-local' : 'attention-offline-local',
        ),
        width: double.infinity,
        color: Theme.of(context).colorScheme.surfaceContainerHighest,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        child: Row(
          children: [
            Icon(interfaceOnline ? Icons.phone_android : Icons.cloud_off),
            const SizedBox(width: 12),
            Expanded(child: Text('$text $reach')),
          ],
        ),
      ),
    );
  }
}
