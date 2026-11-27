import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/auth_service.dart';
import '../../core/database/database_provider.dart';
import '../../core/offline/native_offline_boundary.dart';
import '../../core/offline/typed_operation_record.dart';
import '../../offline/envelope_admission.dart';
import '../../offline/offline_copy.dart' show kExplicitOfflineMessage;
import '../../offline/offline_envelope_contract.dart';
import '../../offline/typed_outbox_author.dart';
import '../../offline/typed_outbox_drain.dart';
import '../../offline/typed_outbox_store.dart';
import 'outbox_store_setup.dart';

/// Feature 39 FR-002 / FR-003 providers for the typed outbox surface.
/// Deny by default: with no admitted envelope there is no partition, nothing
/// is read and every enqueue is refused (online-only).

/// Drift-backed typed outbox (never SharedPreferences).
final typedOutboxStoreProvider = FutureProvider<TypedOutboxStore>((ref) async {
  final db = ref.watch(appDatabaseProvider);
  await ensureOperationOutboxTable(db);
  return DriftTypedOutboxStore(db);
});

/// Generated per-operation payload validators. None are generated yet, so
/// authoring refuses every operation even inside an admitted envelope.
final typedPayloadValidatorsProvider =
    Provider<Map<String, TypedPayloadValidator>>((ref) => const {});

/// Typed drain; null until a profile admits the typed send path and its
/// replay facts (nothing is sent on a guessed entitlement).
final typedOutboxDrainProvider = Provider<TypedOutboxDrain?>((ref) => null);

/// When the admitted datasets were last preloaded; null = never.
final outboxPreloadedAtProvider = Provider<DateTime?>((ref) => null);

/// Admitted envelopes for the signed-in principal and tenant.
final outboxEnvelopesProvider = Provider<List<OfflineEnvelope>>((ref) {
  final auth = ref.watch(authProvider);
  final boundary = ref.watch(nativeOfflineBoundaryProvider);
  final userId = auth.user?.id;
  final tenantId = auth.tenantId;
  if (userId == null || tenantId == null) return const [];
  return [
    for (final e in boundary.envelopes)
      if (envelopeAdmitted(e) &&
          e.partition!.principalId == userId &&
          e.partition!.tenantId == tenantId)
        e,
  ];
});

enum OutboxLock { none, revoked, windowExpired }

final outboxLockProvider = Provider<OutboxLock>((ref) {
  final auth = ref.watch(authProvider);
  if (auth.status != AuthStatus.authenticated) return OutboxLock.revoked;
  final preloadedAt = ref.watch(outboxPreloadedAtProvider);
  if (preloadedAt == null) return OutboxLock.none;
  final age = DateTime.now().toUtc().difference(preloadedAt.toUtc());
  for (final e in ref.watch(outboxEnvelopesProvider)) {
    if (age.inSeconds > e.maxAgeSeconds!) return OutboxLock.windowExpired;
  }
  return OutboxLock.none;
});

/// Open records for every admitted partition of the signed-in user. Bounded
/// per partition by the store (at most `kOutboxBatchLimit`).
final outboxRecordsProvider =
    FutureProvider.autoDispose<List<OutboxOperationRecord>>((ref) async {
      final envelopes = ref.watch(outboxEnvelopesProvider);
      if (envelopes.isEmpty) return const [];
      final store = await ref.watch(typedOutboxStoreProvider.future);
      final seen = <String>{};
      final out = <OutboxOperationRecord>[];
      for (final e in envelopes) {
        final p = e.partition!;
        if (!seen.add('${p.schoolId}|${p.schemaProfileVersion}')) continue;
        out.addAll(
          await store.open(
            principalId: p.principalId,
            tenantId: p.tenantId,
            schoolId: p.schoolId,
          ),
        );
      }
      return out;
    });

/// One new offline mutation, before authoring.
class TypedEnqueueRequest {
  const TypedEnqueueRequest({
    required this.intentId,
    required this.catalogueOperationId,
    required this.payload,
    this.baseVersion,
    this.dependencyVersions = const {},
  });
  final String intentId;
  final String catalogueOperationId;
  final Map<String, Object?> payload;
  final String? baseVersion;
  final Map<String, String> dependencyVersions;
}

typedef TypedEnqueue = Future<OutboxOperationRecord> Function(
  TypedEnqueueRequest request,
);

/// FR-003: the only enqueue path for a new offline mutation. Authoring runs
/// [authorTypedRecord]; a refusal throws [TypedEnqueueRefused] before any
/// write, so the caller stays online-only. Nothing is written as a generic
/// table payload.
final typedEnqueueProvider = Provider<TypedEnqueue>((ref) {
  return (request) async {
    final boundary = ref.read(nativeOfflineBoundaryProvider);
    final envelope = boundary.envelopeFor(request.catalogueOperationId);
    final partition = envelope?.partition;
    // Refuse before reading auth or the store: nothing admitted, nothing read.
    if (envelope == null || partition == null) {
      throw const TypedEnqueueRefused(kExplicitOfflineMessage);
    }
    final auth = ref.read(authProvider);
    if (partition.principalId != auth.user?.id ||
        partition.tenantId != auth.tenantId) {
      throw const TypedEnqueueRefused(kExplicitOfflineMessage);
    }
    final store = await ref.read(typedOutboxStoreProvider.future);
    final open = await store.open(
      principalId: partition.principalId,
      tenantId: partition.tenantId,
      schoolId: partition.schoolId,
    );
    final record = authorTypedRecord(
      boundary: boundary,
      validators: ref.read(typedPayloadValidatorsProvider),
      intentId: request.intentId,
      catalogueOperationId: request.catalogueOperationId,
      partition: partition,
      payload: request.payload,
      authoredAt: DateTime.now(),
      openRecordCount: open.length,
      baseVersion: request.baseVersion,
      dependencyVersions: request.dependencyVersions,
    );
    await store.insert(record);
    ref.invalidate(outboxRecordsProvider);
    return record;
  };
});
