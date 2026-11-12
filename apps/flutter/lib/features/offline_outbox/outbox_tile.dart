import 'package:flutter/material.dart';

import '../../core/offline/typed_operation_record.dart';
import 'outbox_copy.dart';

/// One typed outbox record: icon plus text state label (never colour alone),
/// the authored time, and its single recovery action as a 48 dp button. The
/// layout wraps instead of truncating so it holds at 200 percent text scale.
class OutboxTile extends StatelessWidget {
  const OutboxTile({super.key, required this.record, required this.onAction});

  final OutboxOperationRecord record;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final label = stateLabel(record.state);
    final action = recoveryLabel(actionFor(record));
    final noun = journeyNoun(record.catalogueOperationId);
    return Semantics(
      container: true,
      label: '$noun, $label',
      child: Card(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(stateIcon(record.state), color: scheme.onSurface),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      label,
                      key: Key('outbox-state-${record.intentId}'),
                      style: text.titleSmall,
                      softWrap: true,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                'A $noun created on this device '
                '${_localTime(record.authoredAt)}. It is not on the server '
                'until it uploads.',
                style: text.bodySmall,
                softWrap: true,
              ),
              if (record.lastError != null) ...[
                const SizedBox(height: 4),
                Text(record.lastError!, style: text.bodySmall, softWrap: true),
              ],
              if (action != null) ...[
                const SizedBox(height: 8),
                Align(
                  alignment: AlignmentDirectional.centerEnd,
                  child: OutlinedButton(
                    key: Key('outbox-action-${record.intentId}'),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(48, 48),
                    ),
                    onPressed: onAction,
                    child: Text(action),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

String _localTime(DateTime t) {
  final l = t.toLocal();
  String two(int n) => n.toString().padLeft(2, '0');
  return 'on ${l.year}-${two(l.month)}-${two(l.day)} at '
      '${two(l.hour)}:${two(l.minute)}';
}
