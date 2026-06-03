import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for AdminApi
void main() {
  final instance = BrightpathApi().getAdminApi();

  group(AdminApi, () {
    // Clean up test data (non-production only)
    //
    //Future adminControllerCleanupTestData() async
    test('test adminControllerCleanupTestData', () async {
      // TODO
    });

    // Get import history for the current tenant
    //
    //Future adminControllerGetImportHistory(String limit) async
    test('test adminControllerGetImportHistory', () async {
      // TODO
    });

  });
}
