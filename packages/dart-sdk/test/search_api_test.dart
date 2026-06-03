import 'package:test/test.dart';
import 'package:brightpath_api/brightpath_api.dart';


/// tests for SearchApi
void main() {
  final instance = BrightpathApi().getSearchApi();

  group(SearchApi, () {
    // Get search statistics
    //
    //Future searchControllerGetStats() async
    test('test searchControllerGetStats', () async {
      // TODO
    });

    // Global search across all entities
    //
    //Future searchControllerGlobalSearch(String q, String tenantId, num limit) async
    test('test searchControllerGlobalSearch', () async {
      // TODO
    });

    // Search service health check
    //
    //Future searchControllerHealth() async
    test('test searchControllerHealth', () async {
      // TODO
    });

    // Search students
    //
    //Future searchControllerSearchStudents(String q, String tenantId, String status, num limit, num offset) async
    test('test searchControllerSearchStudents', () async {
      // TODO
    });

  });
}
