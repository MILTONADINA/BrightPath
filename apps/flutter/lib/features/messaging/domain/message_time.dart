/// Converts a backend `timestamptz` instant for local message presentation.
DateTime localMessageInstant(DateTime instant) => instant.toLocal();

bool sameLocalMessageDay(DateTime first, DateTime second) {
  final a = localMessageInstant(first);
  final b = localMessageInstant(second);
  return a.year == b.year && a.month == b.month && a.day == b.day;
}

String messageClockLabel(DateTime instant) {
  final local = localMessageInstant(instant);
  final hour = local.hour.toString().padLeft(2, '0');
  final minute = local.minute.toString().padLeft(2, '0');
  return '$hour:$minute';
}

String messageDateLabel(DateTime instant, {DateTime? now}) {
  final local = localMessageInstant(instant);
  final localNow = localMessageInstant(now ?? DateTime.now());
  if (sameLocalMessageDay(local, localNow)) return 'Today';
  if (sameLocalMessageDay(
    local,
    localNow.subtract(const Duration(days: 1)),
  )) {
    return 'Yesterday';
  }
  return '${local.day}/${local.month}/${local.year}';
}

String messageAgeLabel(DateTime instant, {DateTime? now}) {
  final current = now ?? DateTime.now();
  final diff = current.toUtc().difference(instant.toUtc());
  if (diff.inMinutes < 1) return 'now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m';
  if (diff.inHours < 24) return '${diff.inHours}h';
  if (diff.inDays < 7) return '${diff.inDays}d';
  final local = localMessageInstant(instant);
  return '${local.day}/${local.month}';
}
