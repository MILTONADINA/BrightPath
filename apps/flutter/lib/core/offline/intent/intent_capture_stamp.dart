import 'dart:convert';

import 'intent_record.dart';

/// Local-only key for the session generation an intent was captured under
/// (ADR-012 section 6, F7). It lives in the stored `captured_authority`
/// column next to the FR-013 tuple, so no Drift schema change is needed; it
/// is never part of [CapturedAuthority.toWire] and never reaches the server.
const intentCaptureGenerationKey = 'bp_capture_generation';

/// The stored column for [authority] plus [generation]; null when neither is
/// known (the pre-generation layout).
String? encodeCaptureColumn(CapturedAuthority? authority, String? generation) {
  if (authority == null && generation == null) return null;
  return jsonEncode({
    ...?authority?.toWire(),
    if (generation != null) intentCaptureGenerationKey: generation,
  });
}

Map<String, Object?>? _decode(String? column) {
  if (column == null) return null;
  final decoded = jsonDecode(column);
  return decoded is Map ? Map<String, Object?>.from(decoded) : null;
}

/// The FR-013 tuple stored in [column], or null when only a generation (or
/// nothing) was captured. A malformed tuple throws, so the row locks.
CapturedAuthority? captureColumnAuthority(String? column) {
  final map = _decode(column);
  if (map == null || !map.containsKey('school_id')) return null;
  return CapturedAuthority.fromWire(map);
}

/// The capture generation stored in [column], or null for a row captured
/// without one (the drain then fails it closed under a current generation).
String? captureColumnGeneration(String? column) {
  final value = _decode(column)?[intentCaptureGenerationKey];
  return value is String && value.isNotEmpty ? value : null;
}
