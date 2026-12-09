import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/ux/motion_and_targets.dart';
import '../../../l10n/l10n_context.dart';
import '../../../core/time/tenant_clock_provider.dart';
import '../../../core/view_state/view_state.dart';
import '../../../core/view_state/view_state_from_failure.dart';
import '../../../core/view_state/view_state_view.dart';
import '../data/timetable_feed.dart';
import '../providers/timetable_view_provider.dart';
import '../timetable_time.dart';
import 'timetable_dst_note.dart';
import 'timetable_loading_skeleton.dart';
import 'timetable_offline_banner.dart';
import 'timetable_slot_card.dart';
import 'timetable_status_view.dart';

export '../providers/timetable_view_provider.dart'
    show timetableFeedProvider, timetableProvider;

class TimetableScreen extends ConsumerStatefulWidget {
  const TimetableScreen({super.key});

  @override
  ConsumerState<TimetableScreen> createState() => _TimetableScreenState();
}

/// Maps a backend `day_of_week` value to a 1..7 weekday number (Mon..Sun).
///
/// GET /timetables/entries returns raw `timetable_entries` rows where
/// `day_of_week` is a lowercase day NAME string ('monday'..'sunday') —
/// NOT an int. We tolerate the occasional numeric string ('1'..'7') and
/// mixed casing/whitespace so the screen never throws on real data.
int? weekdayFromDayOfWeek(dynamic raw) {
  if (raw is int) return (raw >= 1 && raw <= 7) ? raw : null;
  if (raw is! String) return null;
  final value = raw.trim().toLowerCase();
  const names = <String, int>{
    'monday': 1,
    'tuesday': 2,
    'wednesday': 3,
    'thursday': 4,
    'friday': 5,
    'saturday': 6,
    'sunday': 7,
  };
  if (names.containsKey(value)) return names[value];
  final asInt = int.tryParse(value);
  if (asInt != null && asInt >= 1 && asInt <= 7) return asInt;
  return null;
}

class _TimetableScreenState extends ConsumerState<TimetableScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _dayNumbers = [1, 2, 3, 4, 5, 6, 7]; // DateTime.weekday values

  @override
  void initState() {
    super.initState();
    final today = ref.read(tenantClockProvider).weekday;
    final initialIndex = (today >= 1 && today <= 7) ? today - 1 : 0;
    _tabController = TabController(
      length: _dayNumbers.length,
      vsync: this,
      initialIndex: initialIndex,
    );
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final timetableAsync = ref.watch(timetableFeedProvider);
    final days = [
      context.l10n.mondayShort,
      context.l10n.tuesdayShort,
      context.l10n.wednesdayShort,
      context.l10n.thursdayShort,
      context.l10n.fridayShort,
      context.l10n.saturdayShort,
      context.l10n.sundayShort,
    ];

    final timetableState = viewStateFromAsync<TimetableFeed>(
      timetableAsync,
      scope: context.l10n.timetable,
      // Per-day emptiness is rendered inside the tabs below.
      isEmpty: (_) => false,
      emptyCause: '',
      lastConfirmedAt: (feed) => feed.cachedAt,
    );

    return Scaffold(
      appBar: AppBar(
        title: Text(context.l10n.timetable),
        bottom: TabBar(
          controller: _tabController,
          isScrollable: true,
          // Feature 40 FR-002: a text-only Tab defaults to 46 dp; each day
          // tab is a 48 dp target.
          tabs: days.map((d) => Tab(height: kMinTapTarget, text: d)).toList(),
        ),
      ),
      // Feature 89 US-89.6: a first load shows the timetable skeleton.
      body: timetableState is Loading<TimetableFeed>
          ? const TimetableLoadingSkeleton()
          : ViewStateView<TimetableFeed>(
              state: timetableState,
              errorText: context.l10n.failedLoadTimetable,
              retryLabel: context.l10n.retry,
              staleText: (at) => timetableOfflineText(context, at),
              actions: ViewStateActions(
                onRetry: () => ref.invalidate(timetableFeedProvider),
              ),
              builder: (context, feed) {
                // Only the current published (or superseding) version renders a
                // schedule. Empty, unavailable, locked, expired and withdrawn views
                // show their state and nothing else (FR-013, FR-014, FR-016).
                if (!feed.mayShowSchedule) {
                  return TimetableStatusView(
                    feed: feed,
                    onRetry: () => ref.invalidate(timetableFeedProvider),
                  );
                }
                final entries = feed.rows;
                // Group entries by day_of_week. The backend sends a lowercase day
                // NAME string ('monday'..'sunday'), so map it to a 1..7 weekday
                // number. Entries with an unrecognised day are skipped rather than
                // crashing the screen.
                final byDay = <int, List<Map<String, dynamic>>>{};
                for (final entry in entries) {
                  final day = weekdayFromDayOfWeek(entry['day_of_week']);
                  if (day == null) continue;
                  (byDay[day] ??= []).add(entry);
                }
                // Sort each day by start_time, normalised to HH:mm first so ISO
                // datetime strings and bare "HH:MM" values order consistently.
                for (final list in byDay.values) {
                  list.sort(
                    (a, b) => formatTimetableTime(a['start_time'] as String?)
                        .compareTo(
                          formatTimetableTime(b['start_time'] as String?),
                        ),
                  );
                }

                return Column(
                  children: [
                    // The view-state strip above already shows the offline notice.
                    buildTimetableOfflineStatus(
                      feed,
                      offlineNoticeShown: true,
                    ),
                    Expanded(
                      child: TabBarView(
                        controller: _tabController,
                        children: _dayNumbers.map((dayNum) {
                          final slots = byDay[dayNum] ?? [];
                          final dstNote = timetableDstNoteFor(feed, dayNum);
                          if (slots.isEmpty && dstNote == null) {
                            return ViewStateView<TimetableFeed>(
                              state: Empty(
                                cause: context.l10n.noClassesScheduled,
                              ),
                              builder: (_, __) => const SizedBox.shrink(),
                            );
                          }
                          return ListView(
                            padding: const EdgeInsets.all(16),
                            children: [
                              if (dstNote != null)
                                TimetableDstNote(feed: feed, date: dstNote),
                              if (slots.isEmpty)
                                Center(
                                  child: Text(context.l10n.noClassesScheduled),
                                ),
                              for (final slot in slots)
                                TimetableSlotCard(slot: slot),
                            ],
                          );
                        }).toList(),
                      ),
                    ),
                  ],
                );
              },
            ),
    );
  }
}
