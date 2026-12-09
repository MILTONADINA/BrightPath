import 'package:material_ui/material_ui.dart';

import '../domain/asset_release_admission.dart';

/// Full-screen state for a disabled operation or a missing school scope.
/// Rendering it makes no request.
class AssetUnavailableView extends StatelessWidget {
  const AssetUnavailableView({
    super.key,
    this.title = assetNotAvailableTitle,
    this.body = assetNotAvailableBody,
  });

  /// Shown when the session has no tenant, school or principal.
  const AssetUnavailableView.noScope({super.key})
    : title = 'School not selected',
      body =
          'Sign in to a school account to use asset screens. '
          'Nothing has been sent.';

  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Semantics(
          container: true,
          liveRegion: true,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.block, size: 48, color: theme.colorScheme.outline),
              const SizedBox(height: 16),
              Text(
                title,
                style: theme.textTheme.titleLarge,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(body, textAlign: TextAlign.center),
            ],
          ),
        ),
      ),
    );
  }
}

/// Explicit offline message banner used by both screens.
class AssetOfflineBanner extends StatelessWidget {
  const AssetOfflineBanner({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Semantics(
      container: true,
      liveRegion: true,
      label: 'Offline. $message',
      excludeSemantics: true,
      child: Material(
        color: scheme.secondaryContainer,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              Icon(Icons.cloud_off, color: scheme.onSecondaryContainer),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  message,
                  style: TextStyle(color: scheme.onSecondaryContainer),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
