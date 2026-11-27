import 'intent_catalogue.dart';
import 'intent_partition.dart';

/// Durable lifecycle of one intent. Every server outcome is a typed state;
/// nothing is ever deleted to mean "done" or "failed" (FR-011, FR-012, FR-024).
enum IntentState {
  /// Retained locally; not yet sent.
  queued,

  /// Claimed for a send. A row found here after process death may already
  /// have produced an effect, so recovery turns it into [indeterminate].
  sending,
  committed,
  rejected,

  /// Server deferred it (dependency not yet committed, queue pressure, 429).
  pending,

  /// Recorded for the conflict UI with both versions; never auto-resolved.
  conflicted,

  /// A possible effect with an unknown outcome; resolved only by the
  /// authenticated status endpoint, never by a blind resend.
  indeterminate,
  unauthorized,
  unsupportedVersion,

  /// The authority captured with the intent no longer matches (FR-013).
  changedAuthority;

  /// May be (re)sent automatically under its bound idempotency key.
  bool get dispatchable => this == queued || this == pending;

  /// Needs a person: shown as attention with the work preserved.
  bool get needsAttention =>
      this == rejected ||
      this == conflicted ||
      this == unauthorized ||
      this == unsupportedVersion ||
      this == changedAuthority;

  static IntentState fromName(String name) => IntentState.values.firstWhere(
        (state) => state.name == name,
        // An unknown stored state may describe a possible effect: keep it
        // resolvable by status rather than resendable.
        orElse: () => IntentState.indeterminate,
      );
}

/// FR-013 replay authorization tuple, captured at authoring for comparison
/// only. It never grants anything; the server compares it with current
/// authority before any effect.
final class CapturedAuthority {
  final String schoolId;
  final List<String> roles;
  final int profileVersion;
  final String? rosterVersion;

  const CapturedAuthority({
    required this.schoolId,
    required this.roles,
    required this.profileVersion,
    this.rosterVersion,
  });

  Map<String, Object?> toWire() => {
        'school_id': schoolId,
        'roles': roles,
        'profile_version': profileVersion,
        if (rosterVersion != null) 'roster_version': rosterVersion,
      };

  static CapturedAuthority? fromWire(Map<String, Object?>? json) {
    if (json == null) return null;
    return CapturedAuthority(
      schoolId: json['school_id']! as String,
      roles: [for (final role in json['roles']! as List) role as String],
      profileVersion: json['profile_version']! as int,
      rosterVersion: json['roster_version'] as String?,
    );
  }
}

/// One generated, allowlisted operation record (FR-007, FR-008). Identity
/// fields are fixed at authoring and never recomputed: the intent id, the
/// idempotency key, the semantic digest, the sequence and the dependencies
/// survive restart byte-for-byte. A transport request id is not a field.
final class OperationIntent {
  final String intentId;
  final IntentPartition partition;
  final IntentOperationId operation;
  final String recordId;

  /// The semantic request, already admitted and normalised.
  final Map<String, Object?> payload;
  final String? baseVersion;
  final List<String> dependencies;
  final String idempotencyKey;
  final String semanticDigest;
  final int sequence;
  final CapturedAuthority? capturedAuthority;
  final IntentState state;
  final int attempts;
  final int? notBeforeAt;

  /// Stable server or client error code; never a message or payload value.
  final String? lastCode;
  final String? conflictId;
  final int createdAt;

  /// Session generation the intent was captured under (ADR-012 F7). Local
  /// fencing key only: never sent, never an authority.
  final String? captureGeneration;

  const OperationIntent({
    required this.intentId,
    required this.partition,
    required this.operation,
    required this.recordId,
    required this.payload,
    required this.baseVersion,
    required this.dependencies,
    required this.idempotencyKey,
    required this.semanticDigest,
    required this.sequence,
    required this.capturedAuthority,
    required this.state,
    required this.attempts,
    required this.notBeforeAt,
    required this.lastCode,
    required this.conflictId,
    required this.createdAt,
    this.captureGeneration,
  });

  /// The `SyncOperationRecordDto` body. Scope is never in the body: the
  /// server derives principal, tenant and school from the verified session.
  Map<String, Object?> toWire() => {
        'operation_id': operation.wireId,
        'intent_id': intentId,
        'idempotency_key': idempotencyKey,
        'semantic_digest': semanticDigest,
        'sequence': sequence,
        'dependencies': dependencies,
        'record_id': recordId,
        if (baseVersion != null) 'base_version': baseVersion,
        if (operation.action == IntentAction.upsert) 'payload': payload,
        if (capturedAuthority != null)
          'captured_authority': capturedAuthority!.toWire(),
      };
}

/// Idempotency key bound to an intent at authoring. Derived once and stored;
/// it matches the backend `^[A-Za-z0-9._:-]{8,128}$` contract.
String idempotencyKeyForIntent(String intentId) => 'intent:$intentId';
