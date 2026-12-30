import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';
import '../data/timetable_feed.dart';
import 'timetable_freshness_header.dart';

/// School-local dates (from the view's `labels.dst_transition_dates`) on which
/// the school's UTC offset changes and that fall on [weekday] (1..7, Mon..Sun).
/// Null when the day has none, so unaffected days carry no note.
List<DateTime>? timetableDstNoteFor(TimetableFeed feed, int weekday) {
  final dates = feed.freshness?.daylightSavingDates ?? const <String>[];
  final matches = <DateTime>[];
  for (final raw in dates) {
    final date = DateTime.tryParse(raw);
    if (date != null && date.weekday == weekday) matches.add(date);
  }
  return matches.isEmpty ? null : matches;
}

/// "Clocks change on 29 Mar. Times shown are school time (Africa/Cairo)."
///
/// Slot times are school-local wall-clock values; on a clock-change day the
/// note says so in words, so colour or an icon is never the only carrier.
class TimetableDstNote extends StatelessWidget {
  const TimetableDstNote({required this.feed, required this.date, super.key});

  final TimetableFeed feed;
  final List<DateTime> date;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final timezone = feed.freshness?.schoolTimezone ?? '';
    final days = date.map((d) => formatTimetableDate(context, d)).join(', ');
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Card(
        margin: EdgeInsets.zero,
        color: theme.colorScheme.secondaryContainer,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                Icons.schedule_outlined,
                size: 20,
                color: theme.colorScheme.onSecondaryContainer,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  context.l10n.timetableDstNote(days, timezone),
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: theme.colorScheme.onSecondaryContainer,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
