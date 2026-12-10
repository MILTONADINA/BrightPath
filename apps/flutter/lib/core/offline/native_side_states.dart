import 'package:material_ui/material_ui.dart';

import '../api/error_envelope_contract.dart';

/// Feature 25 (FR-007, US-25.3): unauthorized, revoked, profile-disabled,
/// unsupported app version and provider degraded are five different states
/// with five different safe actions. Interface-online, a received push and
/// provider acceptance never stand in for reachability, read or settlement.
enum NativeSideState {
  unauthorized,
  revoked,
  profileDisabled,
  unsupportedAppVersion,
  providerDegraded,
}

enum SideStateAction {
  signIn,
  accessRemovedContactAdmin,
  notAvailableForYourSchool,
  updateTheApp,
  waitAndCheckStatus,
}

class SideStateSpec {
  const SideStateSpec({
    required this.state,
    required this.title,
    required this.body,
    required this.actionLabel,
    required this.action,
    required this.icon,
  });

  final NativeSideState state;
  final String title;
  final String body;
  final String actionLabel;
  final SideStateAction action;
  final IconData icon;
}

const String _workKept =
    'Work you recorded on this phone is kept and is not yet saved on the server.';

const Map<NativeSideState, SideStateSpec> sideStateSpecs = {
  NativeSideState.unauthorized: SideStateSpec(
    state: NativeSideState.unauthorized,
    title: 'Sign in again',
    body: 'Your session ended. $_workKept',
    actionLabel: 'Sign in',
    action: SideStateAction.signIn,
    icon: Icons.login,
  ),
  NativeSideState.revoked: SideStateSpec(
    state: NativeSideState.revoked,
    title: 'Access removed',
    body:
        'Your access to this school was removed. Ask your school '
        'administrator. $_workKept',
    actionLabel: 'Contact your administrator',
    action: SideStateAction.accessRemovedContactAdmin,
    icon: Icons.person_off_outlined,
  ),
  NativeSideState.profileDisabled: SideStateSpec(
    state: NativeSideState.profileDisabled,
    title: 'Not available for your school',
    body: 'This feature is not turned on for your school. $_workKept',
    actionLabel: 'Back to home',
    action: SideStateAction.notAvailableForYourSchool,
    icon: Icons.block,
  ),
  NativeSideState.unsupportedAppVersion: SideStateSpec(
    state: NativeSideState.unsupportedAppVersion,
    title: 'Update the app',
    body:
        'This version of the app is no longer supported. Update it to '
        'continue. $_workKept',
    actionLabel: 'Update the app',
    action: SideStateAction.updateTheApp,
    icon: Icons.system_update,
  ),
  NativeSideState.providerDegraded: SideStateSpec(
    state: NativeSideState.providerDegraded,
    title: 'We are checking the result',
    body:
        'A partner service is slow. Nothing will be repeated; we will '
        'check the result for you. $_workKept',
    actionLabel: 'Check status',
    action: SideStateAction.waitAndCheckStatus,
    icon: Icons.hourglass_top,
  ),
};

NativeSideState? sideStateFor(ErrorOutcome outcome) {
  switch (outcome.transition) {
    case ClientTransition.signInAgain:
      return NativeSideState.unauthorized;
    case ClientTransition.accessRemoved:
      return NativeSideState.revoked;
    case ClientTransition.notAvailableForSchool:
      return NativeSideState.profileDisabled;
    case ClientTransition.updateApp:
      return NativeSideState.unsupportedAppVersion;
    case ClientTransition.providerWaitAndCheckStatus:
      return NativeSideState.providerDegraded;
    default:
      return null;
  }
}

/// What the UI may claim. Only a backend answer proves reachability, only an
/// authenticated read proves read, only reconciliation proves settlement.
class PresentedConnectionFacts {
  const PresentedConnectionFacts({
    required bool interfaceOnline,
    required bool backendAnswered,
    required bool pushReceived,
    required bool authenticatedReadConfirmed,
    required bool providerAccepted,
    required bool settlementConfirmed,
  }) : backendReachable = backendAnswered,
       read = authenticatedReadConfirmed,
       settled = settlementConfirmed;

  final bool backendReachable;
  final bool read;
  final bool settled;
}

class NativeSideStateView extends StatelessWidget {
  const NativeSideStateView({
    super.key,
    required this.state,
    required this.onAction,
  });

  final NativeSideState state;
  final ValueChanged<SideStateAction> onAction;

  @override
  Widget build(BuildContext context) {
    final spec = sideStateSpecs[state]!;
    final theme = Theme.of(context);
    return Semantics(
      container: true,
      label: '${spec.title}. ${spec.body}',
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(spec.icon, size: 48, semanticLabel: spec.title),
            const SizedBox(height: 16),
            Text(
              spec.title,
              key: ValueKey('side-state-title-${state.name}'),
              style: theme.textTheme.headlineSmall,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(spec.body, textAlign: TextAlign.center),
            const SizedBox(height: 24),
            ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
              child: FilledButton(
                key: ValueKey('side-state-action-${spec.action.name}'),
                onPressed: () => onAction(spec.action),
                child: Text(spec.actionLabel),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
