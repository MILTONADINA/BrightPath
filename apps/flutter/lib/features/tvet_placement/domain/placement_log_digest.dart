import 'dart:convert';

import 'package:crypto/crypto.dart';

import 'placement_log_draft.dart';

/// Canonical, order-fixed serialization of the learner content plus the
/// identity it is bound to. The digest is an evidence component (FR-014): the
/// server recomputes it, and a supervisor later signs exactly this version.
/// Keys are emitted in a fixed order and absent optionals as JSON null, so the
/// same content always yields the same digest on every device.
String canonicalPlacementLogContent({
  required String clientEntryId,
  required String placementId,
  required String deviceId,
  required int deviceSequence,
  required PlacementLogContent content,
}) {
  final ordered = <String, Object?>{
    'client_entry_id': clientEntryId,
    'placement_id': placementId,
    'device_id': deviceId,
    'device_sequence': deviceSequence,
    'entry_date': content.entryDate,
    'activities_description': content.activities,
    'skills_learned': content.skillsLearned,
    'week_number': content.weekNumber,
  };
  return jsonEncode(ordered);
}

String placementLogDigest(String canonical) =>
    sha256.convert(utf8.encode(canonical)).toString();
