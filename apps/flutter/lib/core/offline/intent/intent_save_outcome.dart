import 'intent_record.dart';

/// What a save surface may truthfully say about a retained intent
/// (FR-009, FR-025). A local save never claims server commitment; only a
/// COMMITTED state is "saved".
enum IntentSaveVerdict {
  /// The server committed it.
  saved,

  /// Retained on this device and waiting (offline, deferred or unknown).
  queued,

  /// Retained, but a person must act (conflict, refusal, authority change).
  attention,
}

IntentSaveVerdict intentSaveVerdict(IntentState? state) => switch (state) {
      IntentState.committed => IntentSaveVerdict.saved,
      null ||
      IntentState.queued ||
      IntentState.sending ||
      IntentState.pending ||
      IntentState.indeterminate =>
        IntentSaveVerdict.queued,
      _ => IntentSaveVerdict.attention,
    };

/// Copy for an attention outcome. The work is preserved in every case.
String intentAttentionMessage(IntentState? state) => switch (state) {
      IntentState.conflicted =>
        'Someone else changed this record. Your version is kept on this '
            'device; review the conflict to decide.',
      IntentState.unauthorized =>
        'Your account can no longer make this change. Your work is kept on '
            'this device.',
      IntentState.changedAuthority =>
        'Your role, school or class assignment changed since this was '
            'recorded. Your work is kept on this device for review.',
      IntentState.unsupportedVersion =>
        'This version of the app can no longer send this change. Update the '
            'app; your work is kept on this device.',
      _ => 'The server did not accept this change. Your work is kept on this '
          'device for review.',
    };
