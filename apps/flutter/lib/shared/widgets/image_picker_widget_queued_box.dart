import 'package:material_ui/material_ui.dart';

/// A durable upload is waiting for connectivity; it is not a retry action.
class QueuedBox extends StatelessWidget {
  final ThemeData theme;

  const QueuedBox({super.key, required this.theme});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: theme.colorScheme.secondaryContainer,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: theme.colorScheme.secondary, width: 1.5),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.cloud_done_outlined,
            color: theme.colorScheme.onSecondaryContainer,
            size: 24,
          ),
          const SizedBox(height: 2),
          Text(
            'Queued',
            style: theme.textTheme.labelSmall?.copyWith(
              color: theme.colorScheme.onSecondaryContainer,
            ),
          ),
        ],
      ),
    );
  }
}
