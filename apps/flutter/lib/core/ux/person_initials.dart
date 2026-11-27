// Feature 40 FR-016 / US-40.3 (BP-UX-PLAIN-CONTENT-001): avatar initials.
//
// Initials are taken per grapheme cluster (Ethiopic syllables and combining
// marks are never split) and never assume a given/family split: a
// single-part name yields one initial. Upper-casing applies only where the
// script has case; other scripts are returned unchanged.
import 'package:flutter/widgets.dart';

/// Placeholder shown when no name is available. It is decorative: the
/// avatar is excluded from semantics and the full name carries meaning.
const String kNoInitials = '?';

String personInitials(String name) {
  final parts = name
      .trim()
      .split(RegExp(r'\s+'))
      .where((p) => p.isNotEmpty)
      .toList(growable: false);
  if (parts.isEmpty) return kNoInitials;
  final first = parts.first.characters.first;
  if (parts.length == 1) return first.toUpperCase();
  return '$first${parts[1].characters.first}'.toUpperCase();
}
