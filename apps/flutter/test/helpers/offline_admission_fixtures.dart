import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';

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
