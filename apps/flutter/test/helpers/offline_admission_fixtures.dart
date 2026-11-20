import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/offline/offline_envelope_contract.dart';

/// Test-only offline envelope covering the queue-capable catalogue operations.
OfflineEnvelope admitAllOfflineEnvelope() => const OfflineEnvelope(
      journeyId: 'TEST_ADMIT_ALL',
      preloadAuthorityOperationId: 'attendance.capture.commit',
      partition: OfflinePartition(
        principalId: 'p',
        tenantId: 't',
        schoolId: 's',
        schemaProfileVersion: '1',
      ),
      datasetVersion: '1',
      maxItems: 10000,
      maxBytes: 1000000000,
      maxAgeSeconds: 86400,
      custodyKeyRef: 'test-key',
      logoutRecovery: 'purge',
      deviceLossRpoStatement: 'Test-only: data is lost on device loss.',
      offlineOperations: [
        NativeCatalogueOperation.attendanceCommit,
        NativeCatalogueOperation.gradeRecord,
        NativeCatalogueOperation.clinicVisitRecord,
        NativeCatalogueOperation.securityRoundRecord,
        NativeCatalogueOperation.securityIncidentReport,
        NativeCatalogueOperation.conversationStart,
        NativeCatalogueOperation.messageSend,
        NativeCatalogueOperation.fileUploadTransfer,
      ],
    );

/// Test-only boundary that admits every catalogue operation offline, so queue
/// mechanics tests can exercise an admitted path. Production admits nothing.
final admitAllCatalogueBoundary = NativeOfflineBoundary(
  profileId: 'TEST_ADMIT_ALL_CATALOGUE',
  operations: [
    for (final id in nativeCatalogueOperationIds())
      NativeAdmittedOperation(
        catalogueOperationId: id,
        offline: true,
        effectfulProvider: false,
      ),
  ],
  envelopes: [admitAllOfflineEnvelope()],
);

/// Test-only boundary that admits only [catalogueOperationId] offline.
NativeOfflineBoundary admitOnly(String catalogueOperationId) =>
    NativeOfflineBoundary(
      profileId: 'TEST_ADMIT_ONLY',
      operations: [
        NativeAdmittedOperation(
          catalogueOperationId: catalogueOperationId,
          offline: true,
          effectfulProvider: false,
        ),
      ],
    );

/// Test-only gate that admits every catalogue operation and binds records to
/// one leaf school, for queue-mechanics tests. Production admits nothing.
OfflineQueueGate admitAllOfflineGate([String organizationId = 'org-1']) =>
    OfflineQueueGate(admitAllCatalogueBoundary,
        organizationId: () => organizationId);
