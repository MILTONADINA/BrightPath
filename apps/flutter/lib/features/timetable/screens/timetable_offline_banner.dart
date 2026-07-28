import 'package:flutter/material.dart';

import '../data/timetable_cache.dart';

/// Formats cache age compactly so the timetable warning stays unobtrusive.
String formatTimetableCacheAge(DateTime cachedAt, {DateTime? now}) {
  final elapsed = (now ?? DateTime.now()).toUtc().difference(cachedAt.toUtc());
  if (elapsed.isNegative || elapsed.inMinutes < 1) return 'just now';
  if (elapsed.inHours < 1) return '${elapsed.inMinutes}m ago';
  if (elapsed.inDays < 1) return '${elapsed.inHours}h ago';
  return '${elapsed.inDays}d ago';
}

/// Builds the source-status strip for [feed].
///
/// Without this source label, a days-old cached schedule looks live and a
/// teacher can walk to a room whose timetable has already changed.
Widget buildTimetableOfflineStatus(TimetableFeed feed) {
  final cachedAt = feed.cachedAt;
  if (cachedAt == null) return const SizedBox.shrink();
  return TimetableOfflineBanner(cachedAt: cachedAt);
}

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
              'Offline — last synced ${formatTimetableCacheAge(cachedAt)}',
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
