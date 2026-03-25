import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Timetable viewer — daily/weekly schedule
class TimetableScreen extends ConsumerStatefulWidget {
  const TimetableScreen({super.key});

  @override
  ConsumerState<TimetableScreen> createState() => _TimetableScreenState();
}

class _TimetableScreenState extends ConsumerState<TimetableScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

  final _schedule = <String, List<_TimeSlot>>{
    'Mon': [
      const _TimeSlot(time: '8:00', subject: 'Mathematics', teacher: 'Mr. Ochieng', room: 'Room 3A'),
      const _TimeSlot(time: '9:00', subject: 'English', teacher: 'Ms. Wanjiku', room: 'Room 3A'),
      const _TimeSlot(time: '10:00', subject: 'Break', teacher: '', room: '', isBreak: true),
      const _TimeSlot(time: '10:30', subject: 'Science', teacher: 'Dr. Kamau', room: 'Lab 1'),
      const _TimeSlot(time: '11:30', subject: 'Kiswahili', teacher: 'Mrs. Akinyi', room: 'Room 3A'),
      const _TimeSlot(time: '12:30', subject: 'Lunch', teacher: '', room: '', isBreak: true),
      const _TimeSlot(time: '2:00', subject: 'Social Studies', teacher: 'Mr. Mwangi', room: 'Room 3A'),
    ],
    'Tue': [const _TimeSlot(time: '8:00', subject: 'CRE', teacher: 'Mrs. Njeri', room: 'Room 3A')],
    'Wed': [const _TimeSlot(time: '8:00', subject: 'Mathematics', teacher: 'Mr. Ochieng', room: 'Room 3A')],
    'Thu': [const _TimeSlot(time: '8:00', subject: 'English', teacher: 'Ms. Wanjiku', room: 'Room 3A')],
    'Fri': [const _TimeSlot(time: '8:00', subject: 'Science', teacher: 'Dr. Kamau', room: 'Lab 1')],
  };

  @override
  void initState() {
    super.initState();
    final today = DateTime.now().weekday; // 1=Mon, 7=Sun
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
    return Scaffold(
      appBar: AppBar(
        title: const Text('Timetable'),
        bottom: TabBar(
          controller: _tabController,
          tabs: _days.map((d) => Tab(text: d)).toList(),
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: _days.map((day) {
          final slots = _schedule[day] ?? [];
          if (slots.isEmpty) {
            return const Center(child: Text('No classes scheduled'));
          }
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: slots.length,
            itemBuilder: (context, index) => _SlotCard(slot: slots[index]),
          );
        }).toList(),
      ),
    );
  }
}

class _TimeSlot {
  final String time, subject, teacher, room;
  final bool isBreak;
  const _TimeSlot({required this.time, required this.subject, required this.teacher, required this.room, this.isBreak = false});
}

class _SlotCard extends StatelessWidget {
  final _TimeSlot slot;
  const _SlotCard({required this.slot});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (slot.isBreak) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(
          children: [
            Text(slot.time, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
            const SizedBox(width: 12),
            Expanded(child: Divider(color: theme.colorScheme.outlineVariant)),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Text(slot.subject, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
            ),
            Expanded(child: Divider(color: theme.colorScheme.outlineVariant)),
          ],
        ),
      );
    }

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          children: [
            // Time
            SizedBox(
              width: 50,
              child: Text(slot.time, style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
            ),
            const SizedBox(width: 12),
            // Subject details
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(slot.subject, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text('${slot.teacher} · ${slot.room}', style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
