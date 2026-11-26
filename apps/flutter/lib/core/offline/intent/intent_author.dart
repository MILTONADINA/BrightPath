import 'package:uuid/uuid.dart';

import 'intent_admission.dart';
import 'intent_canonical_json.dart';
import 'intent_capture_lease.dart';
import 'intent_partition.dart';
import 'intent_record.dart';
import 'intent_refusal.dart';
import 'intent_release_gate.dart';
import 'intent_store.dart';

/// The single entry point that turns an authored mutation into a durable,
/// typed intent (FR-007, FR-008, US-57.2).
///
/// Order of refusal, all before anything is stored or any "saved" UI:
/// closed catalogue (no table names), identifiers, credential and envelope
/// screening, payload allowlist, release-profile gate, then the atomic store
/// write (seal/key failure and storage pressure refuse explicitly). The
/// intent id is generated here, once; a transport request id is never an
/// input.
///
/// ADR-012 F7/F12: the session generation current at capture is stamped on
/// the intent, and when a [IntentCaptureLease] is wired every capture is
/// charged against it; a refused charge stores nothing.
class IntentAuthor {
  final IntentStore _store;
  final IntentReleaseGate _gate;
  final String Function() _newIntentId;
  final Future<String?> Function() _generation;
  final IntentCaptureLease? _lease;

  IntentAuthor({
    required IntentStore store,
    required IntentReleaseGate gate,
    String Function()? newIntentId,
    Future<String?> Function()? captureGeneration,
    IntentCaptureLease? captureLease,
  })  : _store = store,
        _gate = gate,
        _newIntentId = newIntentId ?? (() => const Uuid().v4()),
        _generation = captureGeneration ?? (() async => null),
        _lease = captureLease;

  Future<OperationIntent> author({
    required IntentPartition? partition,
    required String operationId,
    required String recordId,
    Map<String, Object?> payload = const {},
    String? baseVersion,
    List<String> dependencies = const [],
    CapturedAuthority? capturedAuthority,
  }) async {
    if (partition == null) {
      throw const IntentRefusal(IntentRefusalReason.missingScope);
    }
    final operation = admitOperation(operationId);
    admitIdentifiers(recordId, dependencies);
    admitBaseVersion(baseVersion);
    final admitted = admitPayload(operation, payload);
    if (!_gate.admits(operation)) {
      throw IntentRefusal(
        IntentRefusalReason.releaseProfileDisabled,
        operation.wireId,
      );
    }
    if (capturedAuthority != null &&
        capturedAuthority.schoolId != partition.schoolId) {
      // The captured tuple must describe the partition it is stored in.
      throw const IntentRefusal(
        IntentRefusalReason.actionEnvelope,
        'captured_authority',
      );
    }
    final generation = await _generation();
    final leaseRefusal = await _lease?.charge(partition, generation);
    if (leaseRefusal != null) {
      throw IntentRefusal(
        IntentRefusalReason.captureLeaseUnavailable,
        leaseRefusal,
      );
    }
    final digest = intentSemanticDigest(
      operationId: operation.wireId,
      recordId: recordId,
      payload: admitted,
    );
    return _store.retain(
      IntentDraft(
        intentId: _newIntentId(),
        partition: partition,
        operation: operation,
        recordId: recordId,
        payload: admitted,
        canonicalPayload: canonicalJson(admitted),
        baseVersion: baseVersion,
        dependencies: List.unmodifiable(dependencies),
        semanticDigest: digest,
        capturedAuthority: capturedAuthority,
        captureGeneration: generation,
      ),
    );
  }
}
