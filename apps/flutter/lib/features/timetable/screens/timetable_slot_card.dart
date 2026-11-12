import 'package:flutter/material.dart';

import '../../../l10n/l10n_context.dart';
import '../timetable_time.dart';

class TimetableSlotCard extends StatelessWidget {
  final Map<String, dynamic> slot;

  const TimetableSlotCard({required this.slot, super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    // start_time arrives as an ISO datetime string ("1970-01-01T08:00:00.000Z")
    // from the raw Prisma time(6) column — format it to HH:mm for display.
    final startTime = formatTimetableTime(slot['start_time'] as String?);
    // The backend nests the subject (subjects.name) and the teacher
    // (staff.profiles.full_name) — there is NO flat subject_name/teacher_name.
    // Fall back to any legacy flat keys, then to a sensible default.
    final subjects = slot['subjects'];
    final subject = (subjects is Map ? subjects['name'] as String? : null) ??
        slot['subject_name'] as String? ??
        slot['subject'] as String? ??
        context.l10n.classFallback;
    final staff = slot['staff'];
    final profiles = staff is Map ? staff['profiles'] : null;
    final teacher =
        (profiles is Map ? profiles['full_name'] as String? : null) ??
            slot['teacher_name'] as String? ??
            '';
    // The current-view projection may carry resolved display names
    // (`subject_name`, `room_name`); a bare room/subject id is never shown.
    final room = slot['room_name'] as String? ?? slot['room'] as String? ?? '';
    final endTime = formatTimetableTime(slot['end_time'] as String?);
    final semanticsLabel = timetableSlotSemanticsLabel(
      context,
      subject: subject,
      room: room,
      start: startTime,
      end: endTime,
    );

    // One announced unit per slot ("Mathematics, Room 4, 08:00 to 08:40") and
    // a 48dp minimum target (BP-GLOBAL-AC-008).
    return Semantics(
      container: true,
      label: semanticsLabel,
      excludeSemantics: true,
      child: Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 50,
                child: Text(
                  startTime,
                  style: theme.textTheme.bodySmall
                      ?.copyWith(fontWeight: FontWeight.bold),
                ),
              ),
              Expanded(
                child: Card(
                  margin: EdgeInsets.zero,
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: 48),
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            subject,
                            style: theme.textTheme.titleSmall
                                ?.copyWith(fontWeight: FontWeight.bold),
                          ),
                          if (teacher.isNotEmpty || room.isNotEmpty)
                            Text(
                              '$teacher${room.isNotEmpty ? ' · $room' : ''}',
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: theme.colorScheme.onSurfaceVariant,
                              ),
                            ),
                        ],
                      ),
                    ),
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

/// Screen-reader label for one slot: "Mathematics, Room 4, 08:00 to 08:40",
/// or without the room when none is known. Times are school-local.
String timetableSlotSemanticsLabel(
  BuildContext context, {
  required String subject,
  required String room,
  required String start,
  required String end,
}) {
  final until = end.isEmpty ? start : end;
  return room.isEmpty
      ? context.l10n.timetableSlotSemanticsNoRoom(subject, start, until)
      : context.l10n.timetableSlotSemantics(subject, room, start, until);
}
