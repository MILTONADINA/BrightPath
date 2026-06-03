import 'package:flutter/material.dart';
import 'update_checker.dart';
import 'update_launch.dart';

export 'update_force_screen.dart' show ForceUpdateScreen;
export 'update_launch.dart' show launchExternalUrl;

// ---------------------------------------------------------------------------
// Optional update overlay — user can dismiss
// ---------------------------------------------------------------------------

class OptionalUpdateOverlay extends StatefulWidget {
  final UpdateCheckState state;
  final Widget child;

  const OptionalUpdateOverlay({
    super.key,
    required this.state,
    required this.child,
  });

  @override
  State<OptionalUpdateOverlay> createState() => _OptionalUpdateOverlayState();
}

class _OptionalUpdateOverlayState extends State<OptionalUpdateOverlay> {
  bool _dismissed = false;

  @override
  Widget build(BuildContext context) {
    if (_dismissed) return widget.child;

    // Show the underlying app and post the dialog after first frame.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && !_dismissed) {
        _showOptionalDialog(context);
      }
    });

    return widget.child;
  }

  Future<void> _showOptionalDialog(BuildContext context) async {
    final result = widget.state.result;
    if (result == null) return;

    await showModalBottomSheet<void>(
      context: context,
      isDismissible: true,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) => _OptionalUpdateSheet(
        state: widget.state,
        onDismiss: () {
          Navigator.of(context).pop();
          setState(() => _dismissed = true);
        },
      ),
    );

    setState(() => _dismissed = true);
  }
}

class _OptionalUpdateSheet extends StatelessWidget {
  final UpdateCheckState state;
  final VoidCallback onDismiss;

  const _OptionalUpdateSheet({required this.state, required this.onDismiss});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final result = state.result;

    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 8, 24, 32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.new_releases_rounded,
                  color: theme.colorScheme.primary, size: 28,),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'Update Available',
                  style: theme.textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            'Version ${result?.currentVersion ?? 'latest'} is available '
            '(you have ${state.appVersion}). '
            'Update now for the latest features and improvements.',
            style: theme.textTheme.bodyMedium,
          ),
          const SizedBox(height: 24),
          FilledButton.icon(
            onPressed: result != null
                ? () {
                    launchExternalUrl(result.updateUrl);
                    Navigator.of(context).pop();
                  }
                : null,
            icon: const Icon(Icons.download_rounded),
            label: const Text('Update Now'),
          ),
          const SizedBox(height: 8),
          TextButton(
            onPressed: onDismiss,
            child: const Text('Not Now'),
          ),
        ],
      ),
    );
  }
}
