import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../providers/timetable_view_provider.dart';
import '../timetable_time.dart';
import 'timetable_offline_banner.dart';
import 'timetable_slot_card.dart';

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
  final _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  final _dayNumbers = [1, 2, 3, 4, 5, 6, 7]; // DateTime.weekday values

  @override
  void initState() {
    super.initState();
    final today = DateTime.now().weekday;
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

    return Scaffold(
      appBar: AppBar(
        title: const Text('Timetable'),
        bottom: TabBar(
          controller: _tabController,
          isScrollable: true,
          tabs: _days.map((d) => Tab(text: d)).toList(),
        ),
      ),
      body: timetableAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, size: 48, color: Colors.red),
              const SizedBox(height: 16),
              const Text('Failed to load timetable'),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: () => ref.invalidate(timetableFeedProvider),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
        data: (feed) {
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
                  .compareTo(formatTimetableTime(b['start_time'] as String?)),
            );
          }

          return Column(
            children: [
              buildTimetableOfflineStatus(feed),
              Expanded(
                child: TabBarView(
                  controller: _tabController,
                  children: _dayNumbers.map((dayNum) {
                    final slots = byDay[dayNum] ?? [];
                    if (slots.isEmpty) {
                      return const Center(
                        child: Text('No classes scheduled'),
                      );
                    }
                    return ListView.builder(
                      padding: const EdgeInsets.all(16),
                      itemCount: slots.length,
                      itemBuilder: (context, index) {
                        return TimetableSlotCard(slot: slots[index]);
                      },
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
