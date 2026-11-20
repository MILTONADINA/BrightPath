import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';

/// Test-only complete envelope naming [catalogueOperationId]. Feature 39
/// FR-001/FR-002: an operation is offline-capable only when an admitted,
/// complete envelope in the same profile names it, so the fixtures carry one.
OfflineEnvelope testEnvelopeFor(String catalogueOperationId) => OfflineEnvelope(
      journeyId: 'test.$catalogueOperationId',
      preloadAuthorityOperationId: 'test.preload',
      partition: const OfflinePartition(
        principalId: 'p1',
        tenantId: 'tenant-a',
        schoolId: 'org-a',
        schemaProfileVersion: 'v1',
      ),
      datasetVersion: 'd1',
      maxItems: 500,
      maxBytes: 1000000,
      maxAgeSeconds: 3600,
      custodyKeyRef: 'platform-keystore',
      logoutRecovery: 'purge',
      deviceLossRpoStatement:
          'Unsynced work on a lost device is not recoverable.',
      offlineOperations: [catalogueOperationId],
    );

NativeAdmittedOperation _offlineOp(String id) => NativeAdmittedOperation(
      catalogueOperationId: id,
      offline: true,
      effectfulProvider: false,
    );

/// Test-only boundary that admits every catalogue operation offline, so queue
/// mechanics tests can exercise an admitted path. Production admits nothing.
final admitAllCatalogueBoundary = NativeOfflineBoundary(
  profileId: 'TEST_ADMIT_ALL_CATALOGUE',
  operations: [for (final id in nativeCatalogueOperationIds()) _offlineOp(id)],
  envelopes: [
    for (final id in nativeCatalogueOperationIds()) testEnvelopeFor(id),
  ],
);

/// Test-only boundary that admits only [catalogueOperationId] offline.
NativeOfflineBoundary admitOnly(String catalogueOperationId) =>
    NativeOfflineBoundary(
      profileId: 'TEST_ADMIT_ONLY',
      operations: [_offlineOp(catalogueOperationId)],
      envelopes: [testEnvelopeFor(catalogueOperationId)],
    );
