import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/api/api_client.dart';

/// Timetable data from GET /timetables/entries
final timetableProvider = FutureProvider.autoDispose<List<Map<String, dynamic>>>((ref) async {
  final api = ref.read(apiClientProvider);
  final response = await api.get<dynamic>('/timetables/entries');
  final data = response.data;
  if (data is List) return data.cast<Map<String, dynamic>>();
  if (data is Map && data['data'] is List) return (data['data'] as List).cast<Map<String, dynamic>>();
  return [];
});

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

class _TimetableScreenState extends ConsumerState<TimetableScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  final _dayNumbers = [1, 2, 3, 4, 5]; // DateTime.weekday values

  @override
  void initState() {
    super.initState();
    final today = DateTime.now().weekday;
    final initialIndex = (today >= 1 && today <= 5) ? today - 1 : 0;
    _tabController = TabController(length: 5, vsync: this, initialIndex: initialIndex);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final timetableAsync = ref.watch(timetableProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Timetable'),
        bottom: TabBar(
          controller: _tabController,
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
              FilledButton(onPressed: () => ref.invalidate(timetableProvider), child: const Text('Retry')),
            ],
          ),
        ),
        data: (entries) {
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
          // Sort each day by start_time
          for (final list in byDay.values) {
            list.sort((a, b) => (a['start_time'] as String? ?? '').compareTo(b['start_time'] as String? ?? ''));
          }

          return TabBarView(
            controller: _tabController,
            children: _dayNumbers.map((dayNum) {
              final slots = byDay[dayNum] ?? [];
              if (slots.isEmpty) {
                return const Center(child: Text('No classes scheduled'));
              }
              return ListView.builder(
                padding: const EdgeInsets.all(16),
                itemCount: slots.length,
                itemBuilder: (context, index) {
                  final slot = slots[index];
                  return _TimeSlotCard(slot: slot);
                },
              );
            }).toList(),
          );
        },
      ),
    );
  }
}

class _TimeSlotCard extends StatelessWidget {
  final Map<String, dynamic> slot;

  const _TimeSlotCard({required this.slot});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final startTime = slot['start_time'] as String? ?? '';
    // The backend nests the subject (subjects.name) and the teacher
    // (staff.profiles.full_name) — there is NO flat subject_name/teacher_name.
    // Fall back to any legacy flat keys, then to a sensible default.
    final subjects = slot['subjects'];
    final subject = (subjects is Map ? subjects['name'] as String? : null) ??
        slot['subject_name'] as String? ??
        slot['subject'] as String? ??
        'Class';
    final staff = slot['staff'];
    final profiles = staff is Map ? staff['profiles'] : null;
    final teacher = (profiles is Map ? profiles['full_name'] as String? : null) ??
        slot['teacher_name'] as String? ??
        '';
    final room = slot['room'] as String? ?? '';

    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 50,
            child: Text(startTime.length >= 5 ? startTime.substring(0, 5) : startTime,
                style: theme.textTheme.bodySmall?.copyWith(fontWeight: FontWeight.bold),),
          ),
          Expanded(
            child: Card(
              margin: EdgeInsets.zero,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(subject, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold)),
                    if (teacher.isNotEmpty || room.isNotEmpty)
                      Text('$teacher${room.isNotEmpty ? ' · $room' : ''}',
                          style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
