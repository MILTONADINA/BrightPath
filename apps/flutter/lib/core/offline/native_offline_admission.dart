import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_service.dart';
import 'native_offline_boundary.dart';
import 'native_operation_catalogue.dart';
import 'sync_operation.dart';

/// Why an offline record was refused before anything was persisted.
enum OfflineQueueRefusalReason {
  /// The record kind has no catalogue operation (an arbitrary mutation).
  notInCatalogue,

  /// The release profile does not admit the operation for offline use.
  notAdmitted,

  /// The record is not bound to one owner, tenant and leaf school.
  unboundScope,
}

/// Typed, visible refusal to queue an offline record (feature 27 FR-003).
///
/// Extends [StateError] so every save service that already shows a
/// `StateError.message` to the user shows this one too; nothing was saved.
class OfflineQueueRefused extends StateError {
  OfflineQueueRefused(this.reason, {this.catalogueOperationId})
      : super(_messageFor(reason));

  final OfflineQueueRefusalReason reason;

  /// Null when the record kind is not in the catalogue.
  final String? catalogueOperationId;

  static String _messageFor(OfflineQueueRefusalReason reason) =>
      switch (reason) {
        OfflineQueueRefusalReason.unboundScope =>
          'Your account and school are still loading. Nothing was saved on '
              'this device.',
        _ => 'Saving offline is not available in this release. Nothing was '
            'saved on this device. Connect to save.',
      };
}

/// The one admission check every enqueue path passes before the queue is
/// touched (FR-003, FR-005): the record kind must map to a catalogue
/// operation, the release profile must admit that operation offline, and the
/// record must be bound to an owner, tenant and leaf school.
class OfflineQueueGate {
  OfflineQueueGate(this._boundary, {String? Function()? organizationId})
      : _organizationId = organizationId ?? (() => null);

  final NativeOfflineBoundary _boundary;
  final String? Function() _organizationId;

  /// Returns [operation] bound to the leaf school, or throws
  /// [OfflineQueueRefused]. Never writes anything.
  SyncOperation admit(SyncOperation operation) {
    final catalogueId = catalogueOperationIdOf(operation);
    if (catalogueId == null) {
      throw OfflineQueueRefused(OfflineQueueRefusalReason.notInCatalogue);
    }
    if (!_boundary.mayQueue(catalogueId)) {
      throw OfflineQueueRefused(
        OfflineQueueRefusalReason.notAdmitted,
        catalogueOperationId: catalogueId,
      );
    }
    final bound = operation.organizationId.trim().isNotEmpty
        ? operation
        : operation.copyWith(organizationId: _organizationId()?.trim() ?? '');
    if (bound.userId.trim().isEmpty ||
        bound.tenantId.trim().isEmpty ||
        bound.organizationId.isEmpty) {
      throw OfflineQueueRefused(
        OfflineQueueRefusalReason.unboundScope,
        catalogueOperationId: catalogueId,
      );
    }
    return bound;
  }

  /// Throws [OfflineQueueRefused] unless [catalogueOperationId] may queue;
  /// used before any local staging (for example an outbox file copy).
  void requireAdmitted(String catalogueOperationId) {
    if (_boundary.mayQueue(catalogueOperationId)) return;
    throw OfflineQueueRefused(
      catalogueEntryFor(catalogueOperationId) == null
          ? OfflineQueueRefusalReason.notInCatalogue
          : OfflineQueueRefusalReason.notAdmitted,
      catalogueOperationId: catalogueOperationId,
    );
  }

  /// Admits every operation of a batch or refuses the whole batch.
  List<SyncOperation> admitAll(List<SyncOperation> operations) => [
        for (final op in operations) admit(op),
      ];
}

/// The gate for the active release boundary and the signed-in leaf school.
final offlineQueueGateProvider = Provider<OfflineQueueGate>((ref) {
  return OfflineQueueGate(
    ref.watch(nativeOfflineBoundaryProvider),
    organizationId: () => ref.read(authProvider).organizationId,
  );
});
