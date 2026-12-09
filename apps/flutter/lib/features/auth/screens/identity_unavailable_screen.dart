import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/auth/auth_service.dart';
import '../../../l10n/l10n_context.dart';
import '../widgets/logout_prompt.dart';

/// Retry surface for an authenticated session whose tenant/role identity could
/// not be loaded. Falling through to an empty-role dashboard fabricates a
/// student identity and hides a backend failure as valid data.
class IdentityUnavailableScreen extends ConsumerWidget {
  const IdentityUnavailableScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final retrying = ref.watch(authProvider).status == AuthStatus.unknown;
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.cloud_off, size: 56),
              const SizedBox(height: 16),
              Text(
                context.l10n.checkConnectionTryAgain,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 20),
              FilledButton(
                // 48dp minimum touch target (UX_SPEC, Material 3).
                style: FilledButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: retrying
                    ? null
                    : () => ref
                          .read(authProvider.notifier)
                          .refreshIdentityAfterCompliance(),
                child: retrying
                    ? const SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(context.l10n.retry),
              ),
              const SizedBox(height: 12),
              TextButton(
                style: TextButton.styleFrom(minimumSize: const Size(48, 48)),
                onPressed: retrying
                    ? null
                    : () => ref.read(authProvider.notifier).signOutConfirmed(
                          logoutPromptFor(context, ref),
                        ),
                child: Text(context.l10n.logout),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
