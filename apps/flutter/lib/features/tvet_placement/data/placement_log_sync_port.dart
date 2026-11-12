import '../domain/placement_log_operation.dart';
import '../domain/placement_log_policy.dart';

/// Repository port for the single allowlisted operation
/// [PlacementLogOperationKind.submitLogEntry]. The production adapter must be
/// backed by the GENERATED `brightpath_mobile_api` operation for
/// `POST /tvet/logbook-entries` carrying client entry id, device id, device
/// sequence and content digest, sent with the operation id as Idempotency-Key.
///
/// That operation does not exist in the mobile projection today: the
/// generated `TvetApi` lives only in the full `packages/dart-sdk` client and
/// its `CreateLogbookEntryDto` has no provenance fields. Hand-writing a Dio
/// wrapper would violate CLAUDE.md rule 10 ("Generate Dart API client from
/// OpenAPI"), so the only adapter is [DisabledPlacementLogSyncPort].
abstract interface class PlacementLogSyncPort {
  /// Submits exactly one operation. Implementations MUST:
  /// - send nothing other than the generated operation for [op.kind];
  /// - map a duplicate replay to [PlacementLogCommitted] with the same
  ///   version, an out-of-order/diverged version to [PlacementLogConflict];
  /// - map transport loss after send to [PlacementLogIndeterminate], never to
  ///   success.
  Future<PlacementLogSubmitResult> submit(PlacementLogSubmitOperation op);

  /// True only for an adapter that can actually reach the backend.
  bool get isAvailable;
}

/// Deny-by-default adapter. It refuses every submit without any I/O, so an
/// entry stays `pending` on the phone and is never shown as sent.
final class DisabledPlacementLogSyncPort implements PlacementLogSyncPort {
  const DisabledPlacementLogSyncPort();

  @override
  bool get isAvailable => false;

  @override
  Future<PlacementLogSubmitResult> submit(
    PlacementLogSubmitOperation op,
  ) async =>
      const PlacementLogSyncUnavailable(PlacementLogRefusal.syncDisabled);
}
