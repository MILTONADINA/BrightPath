import '../../../shared/utils/uuid_validation.dart';
import '../domain/placement_log_draft.dart';
import '../domain/placement_log_policy.dart';

final RegExp _isoDate = RegExp(r'^\d{4}-\d{2}-\d{2}$');

/// Client-side shape checks for UX only; the backend remains authoritative
/// (CLAUDE.md rule 10). Returns a refusal code, or null when acceptable.
String? validatePlacementLogContent({
  required String placementId,
  required PlacementLogContent content,
  required PlacementLogBounds bounds,
}) {
  if (!bounds.isApproved) return PlacementLogRefusal.boundsUnapproved;
  if (!isUuid(placementId)) return PlacementLogRefusal.contentInvalid;
  if (!_validDate(content.entryDate)) return PlacementLogRefusal.contentInvalid;
  final activities = content.activities.trim();
  if (activities.isEmpty || activities.length > bounds.maxActivitiesChars) {
    return PlacementLogRefusal.contentInvalid;
  }
  final skills = content.skillsLearned;
  if (skills != null && skills.length > bounds.maxSkillsChars) {
    return PlacementLogRefusal.contentInvalid;
  }
  final week = content.weekNumber;
  if (week != null && week < 1) return PlacementLogRefusal.contentInvalid;
  return null;
}

bool _validDate(String value) {
  if (!_isoDate.hasMatch(value)) return false;
  final parsed = DateTime.tryParse(value);
  if (parsed == null) return false;
  // Reject rollovers such as 2026-02-31.
  final round =
      '${parsed.year.toString().padLeft(4, '0')}-'
      '${parsed.month.toString().padLeft(2, '0')}-'
      '${parsed.day.toString().padLeft(2, '0')}';
  return round == value;
}

/// Normalizes optional free text: blank becomes null, so the digest is stable.
String? normalizeOptionalText(String? value) {
  final trimmed = value?.trim();
  return (trimmed == null || trimmed.isEmpty) ? null : trimmed;
}
