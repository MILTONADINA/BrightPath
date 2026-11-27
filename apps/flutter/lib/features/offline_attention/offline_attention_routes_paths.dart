import '../../core/offline/native_side_states.dart';

/// Route paths of the Feature 25 attention and side-state screens.
const String offlineAttentionPath = '/offline/attention';
const String offlineSideStatePattern = '/offline/side-state/:state';
const String offlineSupportPath = '/offline/support';

String sideStatePath(NativeSideState state) =>
    '/offline/side-state/${state.name}';

String supportPathFor(NativeSideState? state) => state == null
    ? offlineSupportPath
    : '$offlineSupportPath?from=${state.name}';

/// Closed parse of a route segment; unknown text is not a side state.
NativeSideState? parseSideState(String? raw) {
  for (final state in NativeSideState.values) {
    if (state.name == raw) return state;
  }
  return null;
}
