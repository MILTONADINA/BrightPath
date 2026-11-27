import '../session_generation_fence.dart';
import 'intent_partition.dart';
import 'intent_record.dart';
import 'intent_store.dart';

/// The session generation current now, read from the custody entry; null
/// when the entry carries none (see [generationMayDispatch]).
typedef IntentGenerationResolver = Future<String?> Function();

/// Owner decision O10 (ADR-012): may never-sent intents captured under an
/// earlier generation be re-bound after the same principal and scope sign in
/// again? The owner recorded "yes, same principal and scope only", but the
/// ADR requires a new clause relaxing `NATIVE-SESSION-AC-003` first, and none
/// exists. So the default is [denied]; [samePrincipalAndScope] is enabled
/// only from an approved profile that cites that clause.
enum IntentGenerationRebind {
  /// Stale-generation intents are quarantined under their owner and counted
  /// in the RPO ([IntentStoreGeneration.staleGenerationCount]).
  denied,

  /// Never-sent stale intents of the active partition are stamped with the
  /// current generation and sent; NestJS re-authorizes each at effect time.
  samePrincipalAndScope,
}

/// Applies the F7 generation fence to the loaded intents of [partition]
/// before planning. A dispatchable intent whose capture generation is not
/// current is either re-bound (O10 enabled, never sent) or moved to
/// CHANGED_AUTHORITY with [intentStaleGenerationCode]; it is never sent
/// under the new generation and never deleted. Returns how many rows changed,
/// so the caller reloads before planning.
Future<int> fenceIntentGenerations({
  required IntentStore store,
  required IntentPartition partition,
  required List<OperationIntent> intents,
  required String? current,
  required IntentGenerationRebind rebind,
}) async {
  var changed = 0;
  for (final intent in intents) {
    final fencedStale = intent.state == IntentState.changedAuthority &&
        intent.lastCode == intentStaleGenerationCode;
    if (!intent.state.dispatchable && !fencedStale) continue;
    if (generationMayDispatch(intent.captureGeneration, current)) continue;
    final neverSent = intent.attempts == 0 &&
        (intent.state == IntentState.queued || fencedStale);
    if (rebind == IntentGenerationRebind.samePrincipalAndScope &&
        current != null &&
        neverSent) {
      final rebound = await store.rebindGeneration(
        partition,
        intent.intentId,
        from: intent.state,
        generation: current,
      );
      if (rebound) changed++;
      continue;
    }
    if (fencedStale) continue;
    final quarantined = await store.transition(
      partition,
      intent.intentId,
      from: intent.state,
      to: IntentState.changedAuthority,
      code: intentStaleGenerationCode,
    );
    if (quarantined) changed++;
  }
  return changed;
}
