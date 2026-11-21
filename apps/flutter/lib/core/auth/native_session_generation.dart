import 'dart:convert';
import 'dart:math';

// ADR-012 sections 2 and 4.2: the session generation is the fencing key. It is
// stored in the same refresh-only entry, in the same write, as the refresh
// token. It is not secret. A generation changes only on sign-in (and, later,
// on account/school switch, explicit provider rejection or purge); a refresh
// keeps the generation it read.

/// Field name inside the refresh-only JSON. The codec's map spreads
/// (refresh_only_session.dart) carry it through every rewrite unchanged.
const sessionGenerationField = 'bp_generation';

/// The generation stored in [persisted], or null for an absent entry, a value
/// that is not a JSON object, or a legacy entry written before generations.
String? sessionGeneration(String? persisted) {
  if (persisted == null || persisted.isEmpty) return null;
  try {
    final decoded = json.decode(persisted);
    final value = decoded is Map ? decoded[sessionGenerationField] : null;
    return value is String && value.isNotEmpty ? value : null;
  } on FormatException {
    return null;
  }
}

/// [persisted] with its generation set to [generation]. A value that is not a
/// JSON object is not an SDK session and is returned unchanged.
String withSessionGeneration(String persisted, String? generation) {
  if (generation == null) return persisted;
  try {
    final decoded = json.decode(persisted);
    if (decoded is! Map<String, dynamic>) return persisted;
    return jsonEncode({...decoded, sessionGenerationField: generation});
  } on FormatException {
    return persisted;
  }
}

final Random _generationRandom = Random.secure();

/// A fresh, unguessable generation id (128 bits, hex).
String newSessionGeneration() => List<String>.generate(
      16,
      (_) => _generationRandom.nextInt(256).toRadixString(16).padLeft(2, '0'),
    ).join();
