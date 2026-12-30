import '../../../core/offline/sync_next_action.dart';
import '../../../l10n/app_localizations_generated/l10n/app_localizations.dart';

/// Localized copy for a typed next action (FR-024). It names a safe action;
/// none of them deletes the intent.
String localizedSyncNextAction(AppLocalizations l10n, SyncNextAction action) =>
    switch (action) {
      SyncNextAction.none => l10n.syncNextNone,
      SyncNextAction.retryWhenOnline => l10n.syncNextRetryWhenOnline,
      SyncNextAction.retryLater => l10n.syncNextRetryLater,
      SyncNextAction.signInAgain => l10n.syncNextSignInAgain,
      SyncNextAction.reviewConflict => l10n.syncNextReviewConflict,
      SyncNextAction.reconcileIndeterminate => l10n.syncNextReconcile,
      SyncNextAction.copyThenDiscard => l10n.syncNextCopyThenDiscard,
    };
