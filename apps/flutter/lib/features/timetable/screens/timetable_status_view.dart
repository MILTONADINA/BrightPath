import 'package:material_ui/material_ui.dart';

import '../../../l10n/l10n_context.dart';
import '../data/timetable_feed.dart';
import 'timetable_freshness_header.dart';

/// Every state in which NO schedule is shown (FR-013, FR-014, FR-016): empty
/// ("No timetable published yet"), generic unavailable (cross-school or
/// denied, nothing revealed), locked after an observed revocation, expired past
/// the custody boundary, and withdrawn ("There is no current timetable").
///
/// The copy says what happened and what to do next; no internal id, version id
/// or server text other than the publisher's own withdrawal notice appears.
class TimetableStatusView extends StatelessWidget {
  const TimetableStatusView({
    required this.feed,
    required this.onRetry,
    super.key,
  });

  final TimetableFeed feed;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final (IconData icon, String title, String? body) = switch (feed.status) {
      TimetableFeedStatus.noPublishedVersion => (
        Icons.event_note_outlined,
        l10n.timetableNoPublishedVersion,
        null,
      ),
      TimetableFeedStatus.locked => (
        Icons.lock_outline,
        l10n.timetableLockedTitle,
        l10n.timetableLockedBody,
      ),
      TimetableFeedStatus.expired => (
        Icons.cloud_off_outlined,
        l10n.timetableExpiredTitle,
        l10n.timetableExpiredBody,
      ),
      TimetableFeedStatus.withdrawn => (
        Icons.event_busy_outlined,
        l10n.timetableWithdrawnTitle,
        _withdrawnBody(context),
      ),
      // A custody-ended legacy feed still marked current never shows rows.
      TimetableFeedStatus.current => (
        Icons.cloud_off_outlined,
        l10n.timetableExpiredTitle,
        l10n.timetableExpiredBody,
      ),
      TimetableFeedStatus.unavailable => (
        Icons.info_outline,
        l10n.timetableUnavailableTitle,
        l10n.timetableUnavailableBody,
      ),
    };
    final theme = Theme.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Semantics(
          liveRegion: true,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 48, color: theme.colorScheme.onSurfaceVariant),
              const SizedBox(height: 16),
              Text(
                title,
                style: theme.textTheme.titleMedium,
                textAlign: TextAlign.center,
              ),
              if (body != null) ...[
                const SizedBox(height: 8),
                Text(
                  body,
                  style: theme.textTheme.bodyMedium,
                  textAlign: TextAlign.center,
                ),
              ],
              const SizedBox(height: 16),
              ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
                child: FilledButton(
                  onPressed: onRetry,
                  child: Text(l10n.retry),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String? _withdrawnBody(BuildContext context) {
    final view = feed.withdrawnView;
    final effectiveAt = view?.effectiveAt;
    if (effectiveAt == null) return null;
    final on = context.l10n.timetableWithdrawnOn(
      formatTimetableDate(context, effectiveAt.toLocal()),
    );
    final notice = view?.notice?.trim();
    return notice == null || notice.isEmpty ? on : '$on $notice';
  }
}
