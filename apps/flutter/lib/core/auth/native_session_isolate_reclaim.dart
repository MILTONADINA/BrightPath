part of 'native_session_isolate_mutex.dart';

/// One acquisition attempt's outcome. [answered] is false only when the
/// coordinator was completely silent until the timeout.
class _Attempt {
  const _Attempt({
    required this.granted,
    this.answered = true,
    this.handoff = const _Handoff(null, null),
  });

  final bool granted;
  final bool answered;
  final _Handoff handoff;
}

/// True once [port] has been silent for a whole [window]; the first silent
/// probe only starts the clock, so a busy-but-live coordinator is never
/// replaced on one attempt's evidence.
bool _silenceReachedFor(
  Map<SendPort, DateTime> silentSince,
  SendPort port,
  Duration window,
) {
  final since = silentSince[port];
  return since != null && DateTime.now().difference(since) >= window;
}

/// A coordinator that never answered for a whole [NativeSessionIsolateMutex
/// .leaseTimeout] cannot still own a lease (it answers every command without
/// awaiting and expires an unreleased lease at that deadline), so the dead
/// name may be dropped. Only the mapping this isolate observed is removed; the
/// next attempt registers this isolate's own coordinator and verifies it won
/// the name, so two live coordinators never both serve the name.
void _reclaimStalePort(
  String name,
  Map<SendPort, DateTime> silentSince,
  SendPort stale,
) {
  silentSince.remove(stale);
  if (IsolateNameServer.lookupPortByName(name) == stale) {
    IsolateNameServer.removePortNameMapping(name);
  }
}
