import 'package:material_ui/material_ui.dart';
import 'update_checker.dart';
import 'update_launch.dart';

// ---------------------------------------------------------------------------
// Force update screen — cannot be dismissed
// ---------------------------------------------------------------------------

class ForceUpdateScreen extends StatelessWidget {
  final UpdateCheckState state;

  const ForceUpdateScreen({super.key, required this.state});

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
                      ? () => launchExternalUrl(result.updateUrl)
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
