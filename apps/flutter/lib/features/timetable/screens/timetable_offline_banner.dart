import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';
import '../data/timetable_feed.dart';
import 'timetable_freshness_header.dart';

/// Formats cache age compactly so the timetable warning stays unobtrusive.
String formatTimetableCacheAge(DateTime cachedAt, {DateTime? now}) {
  final elapsed = (now ?? DateTime.now()).toUtc().difference(cachedAt.toUtc());
  if (elapsed.isNegative || elapsed.inMinutes < 1) return 'just now';
  if (elapsed.inHours < 1) return '${elapsed.inMinutes}m ago';
  if (elapsed.inDays < 1) return '${elapsed.inHours}h ago';
  return '${elapsed.inDays}d ago';
}

/// Localized offline notice for a cached timetable ("Offline — last synced
/// 2h ago"), used by the shared view-state strip.
String timetableOfflineText(BuildContext context, DateTime cachedAt) =>
    context.l10n.offlineLastSynced(
      localizedTimetableAge(context, cachedAt, DateTime.now()),
    );

/// Builds the source-status strip for [feed]: version label, school
/// timezone, observation time, stale/withdrawal/replacement notices.
///
/// Without this source label, a days-old cached schedule looks live and a
/// teacher can walk to a room whose timetable has already changed.
///
/// A feed with version metadata gets the full [TimetableFreshnessHeader]; a
/// cached feed with only an observation time gets the compact
/// [TimetableOfflineBanner]; a live feed with neither shows nothing. When the
/// hosting view already shows the offline notice ([offlineNoticeShown]), the
/// offline line is not repeated.
Widget buildTimetableOfflineStatus(
  TimetableFeed feed, {
  bool offlineNoticeShown = false,
}) {
  if (feed.freshness != null) {
    return TimetableFreshnessHeader(
      feed: feed,
      showOfflineLine: !offlineNoticeShown,
    );
  }
  final cachedAt = feed.cachedAt;
  if (feed.isFromCache && cachedAt != null && !offlineNoticeShown) {
    return TimetableOfflineBanner(cachedAt: cachedAt);
  }
  return const SizedBox.shrink();
}

/// Compact offline strip for a bare observation time (no version metadata).
class TimetableOfflineBanner extends StatelessWidget {
  const TimetableOfflineBanner({required this.cachedAt, super.key});

  final DateTime cachedAt;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ColoredBox(
      color: theme.colorScheme.surfaceContainerHighest,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.cloud_off_outlined,
              size: 16,
              color: theme.colorScheme.onSurfaceVariant,
            ),
            const SizedBox(width: 6),
            Text(
              context.l10n.offlineLastSynced(
                localizedTimetableAge(context, cachedAt, DateTime.now()),
              ),
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
