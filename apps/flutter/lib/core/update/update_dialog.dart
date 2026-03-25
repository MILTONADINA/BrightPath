import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';
import 'update_checker.dart';

// ---------------------------------------------------------------------------
// Widgets
// ---------------------------------------------------------------------------

/// Wraps [child] with an update-check gate.
///
/// - On [UpdateStatus.forceUpdate]: replaces the entire screen with a
///   blocking dialog the user cannot dismiss.
/// - On [UpdateStatus.optionalUpdate]: overlays a dismissible sheet on first
///   display, then lets the user through.
/// - On [UpdateStatus.upToDate] (or error): renders [child] directly.
class UpdateGate extends ConsumerWidget {
  final Widget child;

  const UpdateGate({super.key, required this.child});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncState = ref.watch(updateCheckStateProvider);

    return asyncState.when(
      loading: () => child, // Don't block startup on slow network
      error: (_, __) => child, // Non-blocking: let users in on error
      data: (state) {
        switch (state.status) {
          case UpdateStatus.forceUpdate:
            return _ForceUpdateScreen(state: state);
          case UpdateStatus.optionalUpdate:
            return _OptionalUpdateOverlay(state: state, child: child);
          case UpdateStatus.upToDate:
            return child;
        }
      },
    );
  }
}

// ---------------------------------------------------------------------------
// Force update screen — cannot be dismissed
// ---------------------------------------------------------------------------

class _ForceUpdateScreen extends StatelessWidget {
  final UpdateCheckState state;

  const _ForceUpdateScreen({required this.state});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final result = state.result;

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.system_update_alt_rounded,
                  size: 80,
                  color: theme.colorScheme.primary,
                ),
                const SizedBox(height: 24),
                Text(
                  'Update Required',
                  style: theme.textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                Text(
                  'Version ${state.appVersion} is no longer supported. '
                  'Please update to version ${result?.currentVersion ?? 'the latest version'} '
                  'to continue using BrightPath.',
                  style: theme.textTheme.bodyMedium,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 32),
                FilledButton.icon(
                  onPressed: result != null
                      ? () => _launchUrl(result.updateUrl)
                      : null,
                  icon: const Icon(Icons.download_rounded),
                  label: const Text('Update Now'),
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(double.infinity, 52),
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  'This update is required to keep your data secure.',
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                  ),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Optional update overlay — user can dismiss
// ---------------------------------------------------------------------------

class _OptionalUpdateOverlay extends StatefulWidget {
  final UpdateCheckState state;
  final Widget child;

  const _OptionalUpdateOverlay({
    required this.state,
    required this.child,
  });

  @override
  State<_OptionalUpdateOverlay> createState() => _OptionalUpdateOverlayState();
}

class _OptionalUpdateOverlayState extends State<_OptionalUpdateOverlay> {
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
                  color: theme.colorScheme.primary, size: 28),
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
                    _launchUrl(result.updateUrl);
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

// ---------------------------------------------------------------------------
// Programmatic dialog helpers (for use from Riverpod listeners)
// ---------------------------------------------------------------------------

/// Shows the appropriate update dialog based on [state].
///
/// [forceUpdate] dialogs are not dismissible.
/// [optionalUpdate] dialogs can be dismissed.
Future<void> showUpdateDialog(
  BuildContext context,
  UpdateCheckState state,
) async {
  if (state.status == UpdateStatus.upToDate) return;

  if (state.status == UpdateStatus.forceUpdate) {
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => PopScope(
        canPop: false,
        child: AlertDialog(
          title: const Text('Update Required'),
          content: Text(
            'Version ${state.appVersion} is no longer supported. '
            'Please update to continue.',
          ),
          actions: [
            FilledButton(
              onPressed: state.result != null
                  ? () => _launchUrl(state.result!.updateUrl)
                  : null,
              child: const Text('Update Now'),
            ),
          ],
        ),
      ),
    );
  } else {
    await showDialog<void>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Update Available'),
        content: Text(
          'Version ${state.result?.currentVersion} is available. '
          'Update now for the latest features.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Not Now'),
          ),
          FilledButton(
            onPressed: state.result != null
                ? () {
                    _launchUrl(state.result!.updateUrl);
                    Navigator.of(context).pop();
                  }
                : null,
            child: const Text('Update'),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

Future<void> _launchUrl(String url) async {
  final uri = Uri.tryParse(url);
  if (uri == null) return;
  if (await canLaunchUrl(uri)) {
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }
}
