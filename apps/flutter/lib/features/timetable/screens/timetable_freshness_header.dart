import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';

import '../../../l10n/l10n_context.dart';
import '../data/timetable_feed.dart';
import '../timetable_freshness.dart';

/// Plain-language day for a notice ("3 Feb"), never a raw timestamp. Falls back
/// to the ISO date only if the locale has no date symbols loaded.
String formatTimetableDate(BuildContext context, DateTime date) {
  final locale = Localizations.maybeLocaleOf(context)?.toLanguageTag() ?? 'en';
  try {
    return DateFormat.MMMd(locale).format(date);
  } on Object {
    return date.toIso8601String().substring(0, 10);
  }
}

/// Localised age of an observation ("2h ago").
String localizedTimetableAge(BuildContext context, DateTime at, DateTime now) {
  final elapsed = now.toUtc().difference(at.toUtc());
  if (elapsed.isNegative || elapsed.inMinutes < 1) return context.l10n.justNow;
  if (elapsed.inHours < 1) return context.l10n.minutesAgo(elapsed.inMinutes);
  if (elapsed.inDays < 1) return context.l10n.hoursAgo(elapsed.inHours);
  return context.l10n.daysAgo(elapsed.inDays);
}

/// The version and freshness strip above the schedule (FR-013, FR-016):
/// published version label with the school timezone, "Last updated ..." from
/// the observation time (with an offline mark for a cached copy), a stale
/// warning, a scheduled-withdrawal notice and "This timetable was replaced".
/// Shown only for a feed whose schedule may be rendered.
class TimetableFreshnessHeader extends StatelessWidget {
  const TimetableFreshnessHeader({
    required this.feed,
    this.now,
    this.showOfflineLine = true,
    super.key,
  });

  /// False when the hosting view already shows the offline notice.
  final bool showOfflineLine;

  final TimetableFeed feed;

  /// Injected clock for tests; defaults to the device clock.
  final DateTime? now;

  @override
  Widget build(BuildContext context) {
    final freshness = feed.freshness;
    final observedAt = feed.observedAt;
    final at = (now ?? DateTime.now()).toUtc();
    final labels = labelTimetableView(
      hasSlots: feed.rows.isNotEmpty,
      fromCache: feed.isFromCache,
      now: at,
      freshness: freshness,
    );
    final lines = <Widget>[
      if (freshness != null) _line(context, _versionLabel(context, freshness)),
      if (observedAt != null && (showOfflineLine || !feed.isFromCache))
        _line(
          context,
          feed.isFromCache
              ? context.l10n.offlineLastSynced(
                  localizedTimetableAge(context, observedAt, at),
                )
              : context.l10n.timetableLastUpdated(
                  localizedTimetableAge(context, observedAt, at),
                ),
          icon: feed.isFromCache ? Icons.cloud_off_outlined : null,
        ),
      if (labels.contains(TimetableViewLabel.stale))
        _line(context, context.l10n.timetableMayBeOutdated, emphasis: true),
      if (labels.contains(TimetableViewLabel.withdrawalScheduled))
        _line(
          context,
          _withdrawalNotice(context, freshness!),
          icon: Icons.event_busy_outlined,
          emphasis: true,
        ),
      if (feed.replacedOn != null)
        _line(
          context,
          context.l10n.timetableReplacedOn(
            formatTimetableDate(context, feed.replacedOn!.toLocal()),
          ),
          icon: Icons.published_with_changes_outlined,
        ),
    ];
    if (lines.isEmpty) return const SizedBox.shrink();
    return ColoredBox(
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        child: Semantics(
          liveRegion: true,
          container: true,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: lines,
          ),
        ),
      ),
    );
  }

  String _versionLabel(BuildContext context, TimetableFreshness freshness) {
    final number = freshness.versionNo;
    return number == null
        ? context.l10n.timetablePublishedLabel(freshness.schoolTimezone)
        : context.l10n.timetableVersionLabel(number, freshness.schoolTimezone);
  }

  String _withdrawalNotice(BuildContext context, TimetableFreshness freshness) {
    final date = formatTimetableDate(
      context,
      freshness.withdrawalEffectiveAt!.toLocal(),
    );
    final notice = freshness.withdrawalNotice?.trim();
    final scheduled = context.l10n.timetableWithdrawalScheduled(date);
    return notice == null || notice.isEmpty ? scheduled : '$scheduled $notice';
  }

  Widget _line(
    BuildContext context,
    String text, {
    IconData? icon,
    bool emphasis = false,
  }) {
    final theme = Theme.of(context);
    final color = theme.colorScheme.onSurfaceVariant;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          if (icon != null) ...[
            Icon(icon, size: 16, color: color),
            const SizedBox(width: 6),
          ],
          Flexible(
            child: Text(
              text,
              style: theme.textTheme.bodySmall?.copyWith(
                color: color,
                fontWeight: emphasis ? FontWeight.w600 : null,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
