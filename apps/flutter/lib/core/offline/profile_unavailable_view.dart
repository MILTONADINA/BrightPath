import 'package:material_ui/material_ui.dart';

import '../../l10n/l10n_context.dart';

/// Route of the support action: compose a message to the school's
/// administrator. `/messages` is open to every authenticated role.
const String profileUnavailableSupportRoute = '/messages/new';

/// Feature 28 FR-003 / US-28.2 typed unavailable screen.
///
/// Rendered for an operation the school profile does not admit
/// (RELEASE.OPERATION.DISABLED) AND for any unknown route, so an unadmitted
/// deep link and an unknown one look identical. It names no other profile,
/// country or operation, and its status is carried by an icon plus text and a
/// Semantics label, never by colour alone. Touch targets are at least 48 dp.
class ProfileUnavailableView extends StatelessWidget {
  const ProfileUnavailableView({
    super.key,
    required this.onContactSupport,
    required this.onGoHome,
  });

  /// Opens the support route ([profileUnavailableSupportRoute]).
  final VoidCallback onContactSupport;

  /// Leaves the unavailable screen for the role home.
  final VoidCallback onGoHome;

  static const double _minTarget = 48;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.all(32),
            child: Semantics(
              container: true,
              label: l10n.profileUnavailableSemantics,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ExcludeSemantics(
                    child: Icon(
                      Icons.block,
                      size: 56,
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Semantics(
                    header: true,
                    child: Text(
                      l10n.profileUnavailableTitle,
                      key: const Key('profile-unavailable-title'),
                      textAlign: TextAlign.center,
                      style: theme.textTheme.titleMedium,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    l10n.profileUnavailableBody,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 24),
                  // Buttons expose their own label and tap action to
                  // TalkBack/VoiceOver; the visible text is the label.
                  FilledButton.icon(
                    key: const Key('profile-unavailable-support'),
                    onPressed: onContactSupport,
                    style: FilledButton.styleFrom(
                      minimumSize: const Size(_minTarget, _minTarget),
                    ),
                    icon: const Icon(Icons.support_agent),
                    label: Text(l10n.profileUnavailableContactAdmin),
                  ),
                  const SizedBox(height: 12),
                  TextButton(
                    key: const Key('profile-unavailable-home'),
                    onPressed: onGoHome,
                    style: TextButton.styleFrom(
                      minimumSize: const Size(_minTarget, _minTarget),
                    ),
                    child: Text(l10n.profileUnavailableGoHome),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
