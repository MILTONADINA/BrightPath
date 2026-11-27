/// User-facing copy for native view states (feature 41 FR-005/FR-006).
///
/// "Saved" appears only for a server-committed record. Pending work says it
/// is on this device only. No string contains a record's data.
library;

import 'outcome_from_code.dart';

abstract final class ViewStateCopy {
  static const loading = 'Loading';
  static const loadFailed = 'Could not load. Nothing was changed.';
  static const retry = 'Retry';
  static const pending = 'Waiting to sync, on this device only';
  static const saved = 'Saved';
  static const draft = 'Draft, on this device only';
  static const conflicted = 'Changed elsewhere, needs your review';
  static const reviewBoth = 'Review both versions';
  static const indeterminate = 'Outcome unknown, check before repeating';
  static const reconcile = 'Check status';
  static const reconciling = 'Checking with the school server';
  static const retained = 'Held on this device for manual recovery';
  static const recover = 'Recover';
  static const rejected = 'Not accepted. Your entry is kept.';
  static const notRequested = 'Nothing loaded yet';

  static String lastConfirmed(String age) => 'Offline. Last confirmed $age';
  static String updated(String scope, String age) =>
      scope.isEmpty ? 'Updated $age' : '$scope. Updated $age';
  static String queued(String age) => 'Queued $age';

  /// Side-state message and its single action label.
  static (String message, String action) side(UiOutcome outcome) =>
      switch (outcome) {
        UiOutcome.unauthorized => (
            'Your session ended. Sign in to continue; your draft is kept.',
            'Sign in',
          ),
        UiOutcome.revoked => (
            'Your access changed. This content has been locked.',
            'Continue',
          ),
        UiOutcome.disabled => (
            'This feature is not available in your plan or release.',
            'OK',
          ),
        UiOutcome.unsupportedVersion => (
            'Update required. Your unsent work is kept on this device.',
            'Update app',
          ),
        UiOutcome.providerDegraded => (
            'A service is slow. Waiting to confirm; this has not failed.',
            'Check status',
          ),
        UiOutcome.conflicted => (conflicted, reviewBoth),
        UiOutcome.indeterminate => (indeterminate, reconcile),
      };
}

/// Compact age text ("just now", "5m ago", "3h ago", "2d ago").
String formatViewStateAge(DateTime at, DateTime now) {
  final elapsed = now.toUtc().difference(at.toUtc());
  if (elapsed.isNegative || elapsed.inMinutes < 1) return 'just now';
  if (elapsed.inHours < 1) return '${elapsed.inMinutes}m ago';
  if (elapsed.inDays < 1) return '${elapsed.inHours}h ago';
  return '${elapsed.inDays}d ago';
}
