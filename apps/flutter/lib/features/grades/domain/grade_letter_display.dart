/// Displays only the letter persisted by the canonical grading workflow.
/// Tenant scales are configurable, so a missing letter cannot be reconstructed
/// from a global A/B/C percentage ladder.
String? authoritativeGradeLetter(Object? raw) {
  final value = raw is String ? raw.trim() : '';
  return value.isEmpty ? null : value;
}
