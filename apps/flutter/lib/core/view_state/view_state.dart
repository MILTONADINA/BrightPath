/// One explicit view-state model for every native data-bearing view (feature
/// 41 FR-005, BP-UX-STATE-MODEL-001; backend policy `ui-outcome.policy.ts`).
///
/// A load failure is [LoadFailed] with retry, never [Empty]. Local pending
/// work is [PendingIntent] ("Waiting to sync, on this device only" plus its
/// age) and never [Committed]: "saved" means the server committed it.
/// [Conflicted], [Indeterminate], [Reconciling] and
/// [RetainedForManualRecovery] carry their own recovery and survive reloads.
library;

import 'outcome_from_code.dart';

/// Stable names, used for Semantics text and tests (mirrors VIEW_STATES).
enum ViewStateKind {
  notRequested,
  loading,
  current,
  empty,
  loadFailed,
  staleOffline,
  localDraft,
  pendingIntent,
  committed,
  conflicted,
  rejected,
  indeterminate,
  reconciling,
  retainedForManualRecovery,
  sideState,
}

sealed class ViewState<T> {
  const ViewState();

  ViewStateKind get kind;

  /// Only a server-committed record may present as saved or with a tick.
  bool get presentsAsSaved => this is Committed<T>;

  /// States whose recovery must survive a reload of the view.
  bool get survivesReload => switch (this) {
        PendingIntent() ||
        Conflicted() ||
        Indeterminate() ||
        Reconciling() ||
        RetainedForManualRecovery() =>
          true,
        _ => false,
      };
}

final class NotRequested<T> extends ViewState<T> {
  const NotRequested();
  @override
  ViewStateKind get kind => ViewStateKind.notRequested;
}

final class Loading<T> extends ViewState<T> {
  const Loading();
  @override
  ViewStateKind get kind => ViewStateKind.loading;
}

/// Authoritative data for [scope], confirmed by the server at [confirmedAt].
final class Current<T> extends ViewState<T> {
  const Current(this.data, {required this.scope, required this.confirmedAt});
  final T data;
  final String scope;
  final DateTime confirmedAt;
  @override
  ViewStateKind get kind => ViewStateKind.current;
}

/// A complete, successful read that holds nothing; [cause] says why.
final class Empty<T> extends ViewState<T> {
  const Empty({required this.cause, this.scope = ''});
  final String cause;
  final String scope;
  @override
  ViewStateKind get kind => ViewStateKind.empty;
}

/// The read failed; recovery is a re-read. Never rendered as empty.
final class LoadFailed<T> extends ViewState<T> {
  const LoadFailed({this.code, this.message});
  final String? code;
  final String? message;
  @override
  ViewStateKind get kind => ViewStateKind.loadFailed;
}

/// Device-held copy; [lastConfirmedAt] is when the server last confirmed it.
final class StaleOffline<T> extends ViewState<T> {
  const StaleOffline(this.data, {required this.lastConfirmedAt});
  final T data;
  final DateTime lastConfirmedAt;
  @override
  ViewStateKind get kind => ViewStateKind.staleOffline;
}

final class LocalDraft<T> extends ViewState<T> {
  const LocalDraft(this.data);
  final T data;
  @override
  ViewStateKind get kind => ViewStateKind.localDraft;
}

/// A durable intent that exists only on this device.
final class PendingIntent<T> extends ViewState<T> {
  const PendingIntent({required this.intentId, required this.queuedAt});
  final String intentId;
  final DateTime queuedAt;
  @override
  ViewStateKind get kind => ViewStateKind.pendingIntent;
}

/// Server committed; the only state that may say "Saved".
final class Committed<T> extends ViewState<T> {
  const Committed(this.data);
  final T data;
  @override
  ViewStateKind get kind => ViewStateKind.committed;
}

final class Conflicted<T> extends ViewState<T> {
  const Conflicted({this.code, this.intentId});
  final String? code;
  final String? intentId;
  @override
  ViewStateKind get kind => ViewStateKind.conflicted;
}

/// The server refused definitively; the intent is retained for editing.
final class Rejected<T> extends ViewState<T> {
  const Rejected({required this.reason, this.code});
  final String reason;
  final String? code;
  @override
  ViewStateKind get kind => ViewStateKind.rejected;
}

/// The effect may or may not exist: reconcile, never repeat.
final class Indeterminate<T> extends ViewState<T> {
  const Indeterminate({this.code, this.intentId});
  final String? code;
  final String? intentId;
  @override
  ViewStateKind get kind => ViewStateKind.indeterminate;
}

final class Reconciling<T> extends ViewState<T> {
  const Reconciling({this.intentId});
  final String? intentId;
  @override
  ViewStateKind get kind => ViewStateKind.reconciling;
}

final class RetainedForManualRecovery<T> extends ViewState<T> {
  const RetainedForManualRecovery({this.intentId});
  final String? intentId;
  @override
  ViewStateKind get kind => ViewStateKind.retainedForManualRecovery;
}

/// FR-006 side state (unauthorized, revoked, disabled, update required,
/// provider degraded). Protected data is never carried here.
final class SideState<T> extends ViewState<T> {
  const SideState(this.outcome, {this.code});
  final UiOutcome outcome;
  final String? code;
  SafeAction get safeAction => safeActionFor(outcome);
  @override
  ViewStateKind get kind => ViewStateKind.sideState;
}
