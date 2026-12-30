import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'update_checker.dart';
import 'update_dialog_widgets.dart';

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
      error: (e, s) => child, // Non-blocking: let users in on error
      data: (state) {
        switch (state.status) {
          case UpdateStatus.forceUpdate:
            return ForceUpdateScreen(state: state);
          case UpdateStatus.optionalUpdate:
            return OptionalUpdateOverlay(state: state, child: child);
          case UpdateStatus.upToDate:
            return child;
        }
      },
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
                  ? () => launchExternalUrl(state.result!.updateUrl)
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
                    launchExternalUrl(state.result!.updateUrl);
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
