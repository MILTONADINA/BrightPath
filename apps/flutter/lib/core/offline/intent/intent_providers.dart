import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../api/api_client.dart';
import '../../auth/auth_service.dart';
import '../../database/database_provider.dart';
import '../connectivity_monitor.dart';
import '../sync_service.dart' show syncQueueProvider;
import 'intent_author.dart';
import 'intent_capture_lease.dart';
import 'intent_dispatcher.dart';
import 'intent_generation_fence.dart';
import 'intent_partition.dart';
import 'intent_record.dart';
import 'intent_release_gate.dart';
import 'intent_sealer.dart';
import 'intent_store.dart';
import 'intent_transport.dart';

/// Native offline release-profile gate. Deny by default: the native release
/// profile is disabled until the session-custody ADR is accepted, so this
/// provider is only ever overridden from an approved profile.
final intentReleaseGateProvider = Provider<IntentReleaseGate>(
  (ref) => const IntentReleaseGate.disabled(),
);

/// At-rest sealer. Refuses until an at-rest representation is approved.
final intentPayloadSealerProvider = Provider<IntentPayloadSealer>(
  (ref) => const RefusingIntentSealer(),
);

/// The signed-in partition read at the moment of the call (FR-010).
final intentPartitionResolverProvider = Provider<IntentPartitionResolver>((
  ref,
) {
  return () {
    final auth = ref.read(authProvider);
    return IntentPartition.tryCreate(
      principalId: auth.user?.id,
      tenantId: auth.tenantId,
      schoolId: auth.organizationId,
    );
  };
});

final intentStoreProvider = Provider<IntentStore>(
  (ref) => IntentStore(
    ref.watch(appDatabaseProvider),
    ref.watch(intentPayloadSealerProvider),
  ),
);

/// ADR-012 F12 offline capture lease. Not wired yet: NestJS issues no capture
/// lease at bind, so nothing could ever observe one. Capture is still denied
/// in production because [intentReleaseGateProvider] is disabled. A profile
/// that enables offline capture must override this with an
/// [IntentCaptureLease] (which refuses capture until a lease is observed)
/// before it is approved.
final intentCaptureLeaseProvider = Provider<IntentCaptureLease?>(
  (ref) => null,
);

/// Owner decision O10. Denied until a clause relaxing
/// `NATIVE-SESSION-AC-003` exists and an approved profile enables it.
final intentGenerationRebindProvider = Provider<IntentGenerationRebind>(
  (ref) => IntentGenerationRebind.denied,
);

/// The current session generation, from the same custody-entry reader the
/// legacy queue stamps with (ADR-012 F7).
final intentSessionGenerationProvider = Provider<IntentGenerationResolver>(
  (ref) => () => ref.read(syncQueueProvider).sessionGeneration(),
);

final intentAuthorProvider = Provider<IntentAuthor>(
  (ref) => IntentAuthor(
    store: ref.watch(intentStoreProvider),
    gate: ref.watch(intentReleaseGateProvider),
    captureGeneration: ref.watch(intentSessionGenerationProvider),
    captureLease: ref.watch(intentCaptureLeaseProvider),
  ),
);

final intentTransportProvider = Provider<IntentTransport>(
  (ref) => DioIntentTransport(ref.read(apiClientProvider).dio),
);

final intentDispatcherProvider = Provider<IntentDispatcher>(
  (ref) => IntentDispatcher(
    store: ref.watch(intentStoreProvider),
    transport: ref.watch(intentTransportProvider),
    gate: ref.watch(intentReleaseGateProvider),
    partition: ref.watch(intentPartitionResolverProvider),
    generation: ref.watch(intentSessionGenerationProvider),
    rebind: ref.watch(intentGenerationRebindProvider),
  ),
);

/// Everything a feature save service needs, as plain collaborators so save
/// services stay unit-testable without a ProviderScope.
final class IntentSaveContext {
  final IntentPartitionResolver partition;
  final IntentAuthor author;
  final Future<Map<String, IntentState>> Function(Iterable<String> intentIds)
      sendNow;
  final bool Function() isOnline;

  const IntentSaveContext({
    required this.partition,
    required this.author,
    required this.sendNow,
    required this.isOnline,
  });
}

/// Resolved lazily inside each closure so building a save service never
/// opens the database or the network before the user actually saves.
final intentSaveContextProvider = Provider<IntentSaveContext>((ref) {
  return IntentSaveContext(
    partition: () => ref.read(intentPartitionResolverProvider)(),
    author: _LazyIntentAuthor(ref),
    sendNow: (ids) => ref.read(intentDispatcherProvider).sendNow(ids),
    isOnline: () => ref.read(isOnlineProvider),
  );
});

final class _LazyIntentAuthor implements IntentAuthor {
  final Ref _ref;
  _LazyIntentAuthor(this._ref);

  @override
  Future<OperationIntent> author({
    required IntentPartition? partition,
    required String operationId,
    required String recordId,
    Map<String, Object?> payload = const {},
    String? baseVersion,
    List<String> dependencies = const [],
    CapturedAuthority? capturedAuthority,
  }) =>
      _ref.read(intentAuthorProvider).author(
            partition: partition,
            operationId: operationId,
            recordId: recordId,
            payload: payload,
            baseVersion: baseVersion,
            dependencies: dependencies,
            capturedAuthority: capturedAuthority,
          );
}
