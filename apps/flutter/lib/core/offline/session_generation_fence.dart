import 'sync_operation.dart';

/// ADR-012 section 6 / F7 — a queued intent dispatches only under the session
/// generation it was captured in.
///
/// The capture generation is recorded at enqueue from the custody entry
/// (`bp_generation`), so it is the fencing key the ADR names. [currentGeneration]
/// null means the current session carries no generation at all (an entry
/// written before generations existed); there is then nothing to compare and
/// the principal/tenant fence alone decides. Otherwise the intent's capture
/// generation must be present and equal: a stale generation and a row with no
/// capture generation both fail closed, and the drain quarantines it under its
/// owner. It is retained, never dropped and never re-bound (O10).
bool queuedIntentMayDispatch(
  SyncOperation operation,
  String? currentGeneration,
) {
  if (currentGeneration == null) return true;
  final captured = operation.captureGeneration;
  return captured.isNotEmpty && captured == currentGeneration;
}
