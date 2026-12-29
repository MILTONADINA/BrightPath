import '../../../core/offline/unified_attention/unified_offline_counts.dart';
import '../../../l10n/app_localizations_generated/l10n/app_localizations.dart';

/// Localised words for the state of saved work.

/// "n waiting to send", "n locked on this phone" and so on.
String offlineWorkStateCount(
  AppLocalizations l10n,
  OfflineWorkState state,
  int count,
) =>
    switch (state) {
      OfflineWorkState.waiting => l10n.offlineWorkWaitingCount(count),
      OfflineWorkState.needsAttention => l10n.offlineWorkDecisionCount(count),
      OfflineWorkState.unknownOutcome => l10n.offlineWorkUnknownCount(count),
      OfflineWorkState.locked => l10n.offlineWorkLockedCount(count),
    };

/// The state of one saved item.
String offlineWorkStateLabel(AppLocalizations l10n, OfflineWorkState state) =>
    switch (state) {
      OfflineWorkState.waiting => l10n.offlineWorkStateWaiting,
      OfflineWorkState.needsAttention => l10n.offlineWorkStateDecision,
      OfflineWorkState.unknownOutcome => l10n.offlineWorkStateUnknown,
      OfflineWorkState.locked => l10n.offlineWorkStateLocked,
    };
