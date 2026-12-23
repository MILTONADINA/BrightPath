import 'package:flutter/foundation.dart';

/// Shown when a save was sent but no answer came back.
const kClinicVisitUnansweredMessage =
    'No answer from the server, so this visit may or may not be saved. '
    'Check the visit list before saving it again.';

/// The request body of one save. [entry] is what the person typed; [stamp]
/// mints the ids and capture time. When [retryOf] carries the same entry it is
/// returned unchanged, so the server sees the same visit and intent again.
Map<String, dynamic> clinicVisitAttemptBody({
  required Map<String, dynamic> entry,
  required Map<String, dynamic> Function() stamp,
  Map<String, dynamic>? retryOf,
}) {
  if (retryOf != null) {
    final previous = Map<String, dynamic>.of(retryOf)
      ..removeWhere(
        (key, _) =>
            const {'id', 'intent_id', 'visit_date', 'visit_time'}.contains(key),
      );
    if (mapEquals(previous, entry)) return retryOf;
  }
  return {...stamp(), ...entry};
}
