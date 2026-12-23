import '../../../core/offline/unified_attention/unified_offline_counts.dart';

/// English copy of the Offline section's saved-work states. In code, like the
/// attention copy, until the localisation owner adds the ARB keys.

const String offlineWorkUnavailableTitle = 'Saved work could not be checked';
const String offlineWorkUnavailableBody =
    'Counts may be incomplete. Nothing was changed or deleted.';
const String offlineWorkTryAgain = 'Try again';
const String offlineStatusUnavailable = 'Status unavailable';
const String offlineStatusChecking = 'Checking saved work';
const String offlineOtherWorkTitle = 'Needs attention';
const String offlineOtherWorkOpen = 'Open needs attention';

String offlineOtherWorkBody(int count) => count == 1
    ? '1 saved item needs attention. This release does not list its task.'
    : '$count saved items need attention. This release does not list their '
        'tasks.';

String offlineWorkStateCount(OfflineWorkState state, int count) =>
    switch (state) {
      OfflineWorkState.waiting => '$count waiting to send',
      OfflineWorkState.needsAttention => '$count needing a decision',
      OfflineWorkState.unknownOutcome => '$count with an unknown outcome',
      OfflineWorkState.locked => '$count locked on this phone',
    };
