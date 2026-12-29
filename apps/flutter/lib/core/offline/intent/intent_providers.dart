import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../api/api_client.dart';
import '../../auth/auth_service.dart';
import '../../database/database_provider.dart';
import '../connectivity_monitor.dart';
import '../sync_service.dart' show syncQueueProvider;
import 'device_key_intent_sealer.dart';
import 'intent_author.dart';
import 'intent_bind_lease.dart';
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

/// At-rest sealer (PROVISIONAL, feature 57). Sealing admits nothing on its
/// own: capture and send stay behind [intentReleaseGateProvider].
final intentPayloadSealerProvider = Provider<IntentPayloadSealer>(
  (ref) => const DeviceKeyIntentSealer(),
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

/// ADR-012 F12 offline capture lease, charged on every capture. It refuses
/// capture until [intentBindLeaseObserverProvider] observes the lease NestJS
/// issued at bind. Process-memory custody: a restart fails closed until the
/// next bind. Capture is also denied while [intentReleaseGateProvider] is
/// disabled.
final intentCaptureLeaseProvider = Provider<IntentCaptureLease>(
  (ref) => IntentCaptureLease(store: MemoryCaptureLeaseStore()),
);

/// Feeds a successful bind response to the capture lease, for the partition
/// and generation current at that moment. Null when an active lease was
/// observed; otherwise the stable reason capture stays refused.
typedef BindLeaseObserver = Future<String?> Function(Object? bindData);

final intentBindLeaseObserverProvider = Provider<BindLeaseObserver>(
  (ref) => (bindData) async => observeBindCaptureLease(
        lease: ref.read(intentCaptureLeaseProvider),
        bindData: bindData,
        partition: ref.read(intentPartitionResolverProvider)(),
        generation: await ref.read(intentSessionGenerationProvider)(),
      ),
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
