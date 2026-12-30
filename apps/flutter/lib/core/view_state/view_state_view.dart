import 'package:material_ui/material_ui.dart';

import 'outcome_from_code.dart';
import 'view_state.dart';
import 'view_state_copy.dart';
import 'view_state_panel.dart';

/// Recovery callbacks a screen can wire. A null callback hides its button, so
/// a view never offers an action its screen cannot perform (deny by default).
class ViewStateActions {
  const ViewStateActions({
    this.onRetry,
    this.onSignIn,
    this.onRevokedContinue,
    this.onUpdate,
    this.onReconcile,
    this.onResolveConflict,
    this.onRecover,
  });

  /// Re-read after a load failure. Never wired to a mutation repeat.
  final VoidCallback? onRetry;
  final VoidCallback? onSignIn;

  /// Runs after content is already locked: quarantine/purge, then redirect.
  final VoidCallback? onRevokedContinue;
  final VoidCallback? onUpdate;

  /// Status check for indeterminate and provider-degraded outcomes.
  final VoidCallback? onReconcile;
  final VoidCallback? onResolveConflict;
  final VoidCallback? onRecover;
}

/// Renders one [ViewState] with Material 3 widgets (feature 41 FR-005).
///
/// A load failure is an error with retry, never empty. Pending work shows
/// "Waiting to sync, on this device only" and its age, never a success tick.
/// Indeterminate offers a status check and no repeat button. Side states
/// never render protected data.
class ViewStateView<T> extends StatelessWidget {
  const ViewStateView({
    required this.state,
    required this.builder,
    this.actions = const ViewStateActions(),
    this.errorText,
    this.retryLabel,
    this.staleText,
    this.now,
    super.key,
  });

  final ViewState<T> state;
  final Widget Function(BuildContext context, T data) builder;
  final ViewStateActions actions;

  /// Screen-specific (localized) load-failure text and retry label.
  final String? errorText;
  final String? retryLabel;

  /// Screen-specific (localized) offline notice for [StaleOffline].
  final String Function(DateTime lastConfirmedAt)? staleText;

  /// Clock for age text; defaults to [DateTime.now].
  final DateTime Function()? now;

  /// Text read by assistive technology for [state].
  static String semanticsFor(ViewState<Object?> state) =>
      'Status: ${state.kind.name}';

  @override
  Widget build(BuildContext context) {
    final at = (now ?? DateTime.now)();
    final s = semanticsFor(state);
    return switch (state) {
      NotRequested() => ViewStatePanel(
          semanticsLabel: s,
          icon: Icons.hourglass_empty,
          message: ViewStateCopy.notRequested,
        ),
      Loading() => ViewStatePanel(
          semanticsLabel: s,
          icon: Icons.hourglass_top,
          message: ViewStateCopy.loading,
          busy: true,
        ),
      Current(:final data, :final scope, :final confirmedAt) => _withStrip(
          context,
          ViewStateCopy.updated(scope, formatViewStateAge(confirmedAt, at)),
          Icons.cloud_done_outlined,
          data,
        ),
      Empty(:final cause) => ViewStatePanel(
          semanticsLabel: '$s. $cause',
          icon: Icons.inbox_outlined,
          message: cause,
        ),
      LoadFailed() => ViewStatePanel(
          semanticsLabel: s,
          icon: Icons.error_outline,
          message: errorText ?? ViewStateCopy.loadFailed,
          actionLabel: retryLabel ?? ViewStateCopy.retry,
          onAction: actions.onRetry,
        ),
      StaleOffline(:final data, :final lastConfirmedAt) => _withStrip(
          context,
          staleText?.call(lastConfirmedAt) ??
              ViewStateCopy.lastConfirmed(
                formatViewStateAge(lastConfirmedAt, at),
              ),
          Icons.cloud_off_outlined,
          data,
        ),
      LocalDraft(:final data) =>
        _withStrip(context, ViewStateCopy.draft, Icons.edit_note, data),
      PendingIntent(:final queuedAt) => ViewStatePanel(
          semanticsLabel: '$s. ${ViewStateCopy.pending}',
          icon: Icons.schedule,
          message: ViewStateCopy.pending,
          detail: ViewStateCopy.queued(formatViewStateAge(queuedAt, at)),
        ),
      Committed(:final data) => _withStrip(
          context,
          ViewStateCopy.saved,
          Icons.check_circle_outline,
          data,
        ),
      Conflicted() => ViewStatePanel(
          semanticsLabel: s,
          icon: Icons.compare_arrows,
          message: ViewStateCopy.conflicted,
          actionLabel: ViewStateCopy.reviewBoth,
          onAction: actions.onResolveConflict,
        ),
      Rejected(:final reason) => ViewStatePanel(
          semanticsLabel: s,
          icon: Icons.block,
          message: ViewStateCopy.rejected,
          detail: reason,
        ),
      Indeterminate() => ViewStatePanel(
          semanticsLabel: s,
          icon: Icons.help_outline,
          message: ViewStateCopy.indeterminate,
          actionLabel: ViewStateCopy.reconcile,
          onAction: actions.onReconcile,
        ),
      Reconciling() => ViewStatePanel(
          semanticsLabel: s,
          icon: Icons.sync,
          message: ViewStateCopy.reconciling,
          busy: true,
        ),
      RetainedForManualRecovery() => ViewStatePanel(
          semanticsLabel: s,
          icon: Icons.inventory_2_outlined,
          message: ViewStateCopy.retained,
          actionLabel: ViewStateCopy.recover,
          onAction: actions.onRecover,
        ),
      SideState(:final outcome) => _side(s, outcome),
    };
  }

  Widget _withStrip(BuildContext context, String text, IconData icon, T data) {
    return Column(
      children: [
        ViewStateStrip(text: text, icon: icon),
        Expanded(child: builder(context, data)),
      ],
    );
  }

  Widget _side(String s, UiOutcome outcome) {
    final (message, label) = ViewStateCopy.side(outcome);
    final VoidCallback? action = switch (outcome) {
      UiOutcome.unauthorized => actions.onSignIn,
      UiOutcome.revoked => actions.onRevokedContinue,
      UiOutcome.disabled => null,
      UiOutcome.unsupportedVersion => actions.onUpdate,
      UiOutcome.providerDegraded => actions.onReconcile,
      UiOutcome.conflicted => actions.onResolveConflict,
      UiOutcome.indeterminate => actions.onReconcile,
    };
    return ViewStatePanel(
      semanticsLabel: '$s ${outcome.name}. $message',
      icon: iconForOutcome(outcome),
      message: message,
      actionLabel: label,
      onAction: action,
    );
  }
}
