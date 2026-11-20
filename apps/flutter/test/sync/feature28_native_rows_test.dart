// Feature 28 FR-004 (BP-COUNTRY-PROFILE-EVIDENCE-001), native side: what the
// native client does with a record kind whose profile admits nothing.
//
// FR-004 requires the future requirement for an unsupported country or
// variant to stay in the FULL-SCOPE GRAPH AND PRODUCT REGISTER with honest,
// visibly unmet evidence tasks, and that removing it from a profile never
// closes, narrows or hides it. The graph
// (docs/architecture/ENGINEERING_GRAPH.md) and the product register
// (docs/product/PRODUCT_REQUIREMENT_REGISTER.csv) are repository
// control-plane records checked by backend/catalogue gates; they have no
// Flutter runtime behaviour, so the row is not provable here. What the native
// app does prove, below, is its half of "never hides it": the closed catalogue
// keeps every record kind listed when a profile admits none of them, and the
// absence is derived from admission (typed unavailable), not by deleting the
// entry.
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:flutter_test/flutter_test.dart';

const _req = 'BP-COUNTRY-PROFILE-EVIDENCE-001';

void main() {
  test(
    '$_req FR-004 NOT_PROVEN (the full-scope graph and product register are '
    'repository control-plane records with no Flutter runtime behaviour)',
    () {
      final ids = nativeCatalogueOperationIds();
      expect(ids, isNotEmpty);

      // FIRST_SCHOOL_PORTAL_V1 admits no native operation; that removes
      // nothing from the client's fixed inventory.
      const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
      expect(v1.operations, isEmpty);
      expect(v1.offlineOperationIds(), isEmpty);

      for (final id in ids) {
        // Still listed after the profile narrowed: never deleted or hidden.
        expect(catalogueEntryFor(id), isNotNull, reason: id);
        expect(
          catalogueOperationIdFor(
            table: catalogueEntryFor(id)!.table,
            type: catalogueEntryFor(id)!.type,
            offlineAction: catalogueEntryFor(id)!.offlineAction,
          ),
          id,
          reason: id,
        );
        // Visibly unmet, not silently closed: absent online and offline.
        expect(v1.mayQueue(id), isFalse, reason: id);
        expect(
          v1.stateOf(id, online: true),
          NativeOperationState.absent,
          reason: id,
        );
        expect(
          v1.stateOf(id, online: false),
          NativeOperationState.absent,
          reason: id,
        );
        expect(v1.entryStatus(id, online: true), isNull, reason: id);
      }
    },
  );
}
