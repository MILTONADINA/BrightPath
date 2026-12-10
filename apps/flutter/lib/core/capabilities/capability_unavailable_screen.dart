import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';

import 'capability_copy.dart';

/// Fail-closed explanation for a route the projection does not admit,
/// reached by navigation, a deep link or a cached location (FR-009, FR-010).
///
/// It offers no success path and no retry control: the only action is Home.
/// The prototype's screen is never built, so none of its data loads. The
/// router returns here to the original location by itself if the projection
/// later admits it (for example once loading finishes).
class CapabilityUnavailableScreen extends StatelessWidget {
  final String? reason;

  const CapabilityUnavailableScreen({super.key, this.reason});

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;
    final colors = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Not available')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Semantics(
                container: true,
                liveRegion: true,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ExcludeSemantics(
                      child: Icon(
                        Icons.block_outlined,
                        color: colors.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            capabilityDisabledHeadline,
                            style: textTheme.titleMedium,
                          ),
                          const SizedBox(height: 8),
                          Text(
                            capabilityDenialBody(reason),
                            style: textTheme.bodyMedium,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              FilledButton(
                style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: () => context.go('/home'),
                child: const Text('Go to Home'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
