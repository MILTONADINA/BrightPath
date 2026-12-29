import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../auth/sync_session_fence.dart';
import '../../database/app_database.dart';
import 'device_key_intent_sealer.dart';
import 'intent_dispatcher.dart';
import 'intent_generation_fence.dart';
import 'intent_partition.dart';
import 'intent_release_gate.dart';
import 'intent_sealer.dart';
import 'intent_store.dart';
import 'intent_transport.dart';

// ADR-012 F7 (owner decision 2026-11-30): the startup drain, the WorkManager
// job, push receipt and deep-link taps drain typed intents through the SAME
// dispatcher the foreground drain uses. That gives the same generation fence
// (fenceIntentGenerations), the same partition predicate, the same release gate
// and the same sealer. Only the source of the partition differs by isolate.

/// The partition from the in-process session fence (foreground isolate).
IntentPartition? sessionFencePartition() => IntentPartition.tryCreate(
      principalId: SyncSessionFence.userId,
      tenantId: SyncSessionFence.tenantId,
      schoolId: SyncSessionFence.organizationId,
    );

/// The partition from secure storage, read once per background run. The
/// WorkManager isolate has no session-fence mirror, so storage is canonical.
/// Any missing dimension yields null, which drains nothing (fail closed).
Future<IntentPartition?> storedSessionPartition(
  FlutterSecureStorage storage,
) async {
  final userId = await storage.read(key: syncUserIdKey);
  final tenantId = await storage.read(key: syncTenantIdKey);
  final organizationId = await storage.read(key: syncOrganizationIdKey);
  return IntentPartition.tryCreate(
    principalId: userId,
    tenantId: tenantId,
    schoolId: organizationId,
  );
}

/// Builds the typed-intent dispatcher for a non-Riverpod entry point. [gate]
/// and [sealer] default to the values that `intentReleaseGateProvider` and
/// `intentPayloadSealerProvider` use; the gate denies by default, so
/// nothing is sent until an approved profile supplies an admitting gate.
IntentDispatcher sessionIntentDispatcher({
  required AppDatabase database,
  required Dio dio,
  required IntentPartitionResolver partition,
  required IntentGenerationResolver generation,
  IntentReleaseGate gate = const IntentReleaseGate.disabled(),
  IntentPayloadSealer sealer = const DeviceKeyIntentSealer(),
}) =>
    IntentDispatcher(
      store: IntentStore(database, sealer),
      transport: DioIntentTransport(dio),
      gate: gate,
      partition: partition,
      generation: generation,
    );

/// Push receipt and deep-link taps (F7): wake the typed queue. Callers may
/// ignore the future (fire-and-forget); the dispatcher's own re-entrancy guard,
/// generation fence and partition predicate decide what, if anything, is sent.
Future<IntentDrainReport> wakeTypedIntentDrain(
  IntentDispatcher Function() resolve,
) =>
    resolve().drain();
